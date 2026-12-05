import type { Config } from "tailwindcss";

// Token names mirror the prototype (card-expert-prototype.html) so the real
// build keeps the same dark / paper-toned look with one accent color.
const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        panel: "var(--panel)",
        ink: "var(--ink)",
        mute: "var(--mute)",
        line: "var(--line)",
        accent: "var(--acc)",
        "accent-ink": "var(--accink)",
        good: "var(--good)",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "18px",
      },
    },
  },
  plugins: [],
};

export default config;
