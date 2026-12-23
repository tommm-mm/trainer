/** A progress ring with a big number inside (Today, Readiness, Load). */
export function Dial({ size, stroke, pct, color, value, label, children }: {
  size: number;
  stroke: number;
  /** 0–100; above 100 shows a full ring. */
  pct: number;
  color: string;
  value: string;
  label: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const m = size / 2;
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle cx={m} cy={m} r={r} fill="none" stroke="var(--color-neutral-800)" strokeWidth={stroke} />
        {pct > 0 && (
          <circle
            cx={m} cy={m} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} transform={`rotate(-90 ${m} ${m})`}
          />
        )}
      </svg>
      <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-num leading-none text-white" style={{ fontSize: size * 0.37 }}>{value}</span>
        {children}
      </span>
    </span>
  );
}

export const LOAD_COLOR = "#5ab0ff";
export const SLEEP_COLOR = "#b7a6ff";
export const BAND_LOOK = {
  ready: { color: "#34d399", word: "Ready", tint: "#1d3a35" },
  good: { color: "#34d399", word: "Good", tint: "#1d3a35" },
  easy: { color: "#fbbf24", word: "Easy", tint: "#43351b" },
  rest: { color: "#f87171", word: "Rest", tint: "#3d282b" },
  unknown: { color: "#84929a", word: "No data", tint: undefined },
} as const;
export const LOAD_TINT = "#1b3247";
