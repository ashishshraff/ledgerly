"use client";

import { useState } from "react";

const SUGGESTIONS = [
  "Is lounge access free on my Onyx card?",
  "How far am I from the fee waiver?",
  "Best card for fuel?",
  "Any good new lifetime-free card?",
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(q: string) {
    setQuestion(q);
    setBusy(true);
    setAnswer(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setAnswer(res.ok ? data.answer : `Error: ${data.error ?? "something went wrong"}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="p-8 max-[820px]:p-4 max-[820px]:pb-28">
      <h1 className="font-display text-4xl font-extrabold max-[820px]:text-3xl">
        Ask anything about your cards.
      </h1>
      <p className="mt-2 max-w-[46ch] text-mute">
        Answers show their source and when it was last verified.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) ask(question.trim());
        }}
        className="mt-6 flex gap-2 rounded-2xl border border-line bg-panel p-2 pl-4"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Is lounge access free on my Onyx card?"
          className="flex-1 bg-transparent text-lg outline-none"
        />
        <button
          disabled={busy}
          className="rounded-xl bg-accent px-4 py-2 font-semibold text-accent-ink disabled:opacity-60"
        >
          {busy ? "Asking…" : "Ask"}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            className="rounded-full border border-line px-3 py-1.5 text-sm"
          >
            {s}
          </button>
        ))}
      </div>

      {answer && (
        <div className="mt-6 whitespace-pre-wrap rounded-card border border-line bg-panel p-5">
          {answer}
        </div>
      )}
    </main>
  );
}
