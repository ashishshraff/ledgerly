import type { Metadata, Viewport } from "next";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ledgerly",
  description: "Your personal credit card expert.",
  manifest: "/manifest.json",
  icons: [{ rel: "icon", url: "/icon.svg" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {/* Nav renders on every route including /login for simplicity in
            this scaffold; hide it there with a pathname check if that
            bothers you before real use. */}
        <div className="mx-auto grid max-w-[1180px] grid-cols-[200px_1fr] max-[820px]:block">
          <Nav />
          <div className="min-w-0">{children}</div>
        </div>
        {/* Registers the hand-written service worker (public/sw.js) for
            installability and push notifications. See README Phase 0. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(console.error);
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
