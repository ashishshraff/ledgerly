"use client";

import { useState } from "react";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Safe);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export default function PushOptIn() {
  const [status, setStatus] = useState<"idle" | "busy" | "on" | "error">("idle");

  async function enable() {
    setStatus("busy");
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("Push isn't supported in this browser.");
      }
      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await fetch("/api/push/public-key").then((r) => r.json());
      if (!publicKey) throw new Error("VAPID_PUBLIC_KEY is not configured on the server.");

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      setStatus("on");
    } catch {
      setStatus("error");
    }
  }

  if (status === "on") {
    return <p className="text-sm text-good">Push notifications are on for this device.</p>;
  }

  return (
    <div>
      <button
        onClick={enable}
        disabled={status === "busy"}
        className="rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60"
      >
        {status === "busy" ? "Enabling…" : "Enable push notifications on this device"}
      </button>
      {status === "error" && (
        <p className="mt-2 text-sm text-accent">
          Couldn't enable push. Check that VAPID_PUBLIC_KEY is set and that you're on HTTPS or localhost.
        </p>
      )}
    </div>
  );
}
