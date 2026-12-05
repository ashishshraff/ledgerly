/**
 * Read-only Gmail integration, restricted to an explicit sender allowlist.
 * Direct Gmail API, not MCP — see build brief section 5 for why. Never
 * scans the whole inbox: every list call below is scoped with a `from:`
 * filter built from GMAIL_ALLOWLISTED_SENDER_DOMAINS.
 */

import { google } from "googleapis";
import { prisma } from "@/lib/db/client";

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_OAUTH_CLIENT_ID,
    process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    process.env.GMAIL_OAUTH_REDIRECT_URI
  );
}

export function getAuthUrl() {
  const client = oauthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // forces a refresh_token on every connect, not just the first
    scope: SCOPES,
  });
}

export async function exchangeCodeForRefreshToken(code: string) {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) {
    throw new Error(
      "No refresh_token returned. Revoke the app's access in your Google account and try connecting again."
    );
  }
  return tokens.refresh_token;
}

function allowlistedDomains(): string[] {
  return (process.env.GMAIL_ALLOWLISTED_SENDER_DOMAINS || "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
}

export interface FetchedEmail {
  id: string;
  from: string;
  subject: string;
  date: string;
  bodyText: string;
}

export async function fetchAllowlistedEmails(
  userId: string,
  sinceISO?: string
): Promise<FetchedEmail[]> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.gmailRefreshToken) {
    throw new Error("Gmail isn't connected for this user yet.");
  }

  const client = oauthClient();
  client.setCredentials({ refresh_token: user.gmailRefreshToken });
  const gmail = google.gmail({ version: "v1", auth: client });

  const domains = allowlistedDomains();
  if (domains.length === 0) {
    throw new Error("GMAIL_ALLOWLISTED_SENDER_DOMAINS is empty — nothing will be fetched.");
  }
  const fromFilter = domains.map((d) => `from:${d}`).join(" OR ");
  const afterFilter = sinceISO ? ` after:${Math.floor(new Date(sinceISO).getTime() / 1000)}` : "";
  const q = `(${fromFilter})${afterFilter}`;

  const list = await gmail.users.messages.list({ userId: "me", q, maxResults: 25 });
  const messages = list.data.messages ?? [];

  const emails: FetchedEmail[] = [];
  for (const m of messages) {
    if (!m.id) continue;
    const msg = await gmail.users.messages.get({ userId: "me", id: m.id, format: "full" });
    const headers = msg.data.payload?.headers ?? [];
    const from = headers.find((h) => h.name === "From")?.value ?? "";
    const subject = headers.find((h) => h.name === "Subject")?.value ?? "";
    const date = headers.find((h) => h.name === "Date")?.value ?? "";

    const bodyText = extractPlainText(msg.data.payload);
    emails.push({ id: m.id, from, subject, date, bodyText });
  }

  return emails;
}

function extractPlainText(payload: any): string {
  if (!payload) return "";
  if (payload.body?.data) {
    return Buffer.from(payload.body.data, "base64").toString("utf-8");
  }
  for (const part of payload.parts ?? []) {
    if (part.mimeType === "text/plain" && part.body?.data) {
      return Buffer.from(part.body.data, "base64").toString("utf-8");
    }
  }
  // Fall back to the first part with any data (often text/html); strip tags.
  for (const part of payload.parts ?? []) {
    if (part.body?.data) {
      const html = Buffer.from(part.body.data, "base64").toString("utf-8");
      return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
  }
  return "";
}
