"use client";

const PALETTE = [
  ["#7a1f3d", "#e0607e"],
  ["#1f4d7a", "#60a5e0"],
  ["#4a3a14", "#d9b44a"],
  ["#3d1f7a", "#a060e0"],
];

export default function CardTile({
  name,
  bank,
  last4,
  index,
  onClick,
  selected,
}: {
  name: string;
  bank: string;
  last4: string;
  index: number;
  onClick?: () => void;
  selected?: boolean;
}) {
  const [c1, c2] = PALETTE[index % PALETTE.length];
  return (
    <button
      onClick={onClick}
      className={`flex aspect-[1.586] flex-col justify-between rounded-card p-4 text-left text-white shadow-lg transition-transform hover:-translate-y-1 ${
        selected ? "ring-2 ring-accent" : ""
      }`}
      style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
    >
      <div>
        <h3 className="font-display text-lg font-extrabold">{name}</h3>
        <small className="opacity-80">{bank}</small>
      </div>
      <div className="font-display text-sm tracking-widest">•••• {last4}</div>
    </button>
  );
}
