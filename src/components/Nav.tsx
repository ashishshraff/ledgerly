"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Statements and Alerts are Phase 2; linked here already so the nav
// structure doesn't change shape between phases, but their pages are
// stubs until Phase 2 is built.
const ITEMS = [
  { href: "/", label: "Today" },
  { href: "/wallet", label: "Wallet" },
  { href: "/statements", label: "Statements" },
  { href: "/alerts", label: "Alerts" },
  { href: "/radar", label: "Radar" },
  { href: "/credit-score", label: "Score" },
  { href: "/ask", label: "Ask" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <nav className="sticky top-0 flex h-screen w-[200px] flex-col gap-1 p-7 max-[820px]:fixed max-[820px]:bottom-0 max-[820px]:left-0 max-[820px]:right-0 max-[820px]:top-auto max-[820px]:h-auto max-[820px]:w-auto max-[820px]:flex-row max-[820px]:border-t max-[820px]:border-line max-[820px]:bg-panel max-[820px]:p-2">
      <div className="mb-8 font-display text-xl font-extrabold max-[820px]:hidden">
        Ledger<span className="text-accent">ly</span>
      </div>
      {ITEMS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-xl px-3 py-2 text-center text-sm font-semibold max-[820px]:flex-1 sm:text-left ${
              active ? "bg-panel text-ink" : "text-mute"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
