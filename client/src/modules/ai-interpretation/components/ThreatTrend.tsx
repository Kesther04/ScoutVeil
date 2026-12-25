import { useState, type ReactElement } from "react";
import { HIGH_FROM, MEDIUM_FROM } from "../../../shared/constants/threatLevels";
import { formatDate } from "../../../shared/utils/formatDate";
import type { ThreatScore } from "../types";

const WIDTH = 300;
const HEIGHT = 80;

/** The score over the last 60 days, by actual date: scores are only stored
 *  when something happened, or once a day. */
export default function ThreatTrend({
  history,
}: {
  history: ThreatScore["history"];
}): ReactElement | null {
  const [active, setActive] = useState<number | null>(null);
  if (history.length < 2) return null;

  const times = history.map(({ date }) => new Date(date).getTime());
  const [start, end] = [times[0], times[times.length - 1]];
  const points = history.map(({ score }, index) => ({
    x: 4 + ((times[index] - start) / (end - start)) * (WIDTH - 8),
    y: toY(score),
  }));
  const current = active === null ? null : { ...history[active], ...points[active] };
  const last = history[history.length - 1];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label={`Score went from ${history[0].score} to ${last.score} since ${formatDate(history[0].date)}`}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - box.left) / box.width) * WIDTH;
          setActive(
            points.reduce(
              (best, point, index) =>
                Math.abs(point.x - x) < Math.abs(points[best].x - x) ? index : best,
              0
            )
          );
        }}
        onPointerLeave={() => setActive(null)}
      >
        {[MEDIUM_FROM, HIGH_FROM].map((score) => (
          <line
            vectorEffect="non-scaling-stroke"
            key={score}
            x1={0}
            x2={WIDTH}
            y1={toY(score)}
            y2={toY(score)}
            stroke="#ffffff"
            strokeOpacity={0.12}
            strokeDasharray="3 4"
          />
        ))}
        <polyline
          vectorEffect="non-scaling-stroke"
          points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
          fill="none"
          stroke="#E8A64A"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {current && (
          <circle
            cx={current.x}
            cy={current.y}
            r={4}
            fill="#E8A64A"
            stroke="#12141D"
            strokeWidth={2}
          />
        )}
      </svg>
      {current && (
        <div
          className="pointer-events-none absolute bottom-full z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#12141D] px-2 py-1 text-xs text-[#E4E2ED]"
          style={{ left: `${Math.min(80, Math.max(20, (current.x / WIDTH) * 100))}%` }}
        >
          {Math.round(current.score)}
          <span className="text-[#94A3B8]"> · {formatDate(current.date)}</span>
        </div>
      )}
      <p className="text-xs text-[#94A3B8] mt-1">
        Since {formatDate(history[0].date)}. Dashed lines: Medium from {MEDIUM_FROM}, High from{" "}
        {HIGH_FROM}
      </p>
    </div>
  );
}

const toY = (score: number) => 4 + (1 - score / 100) * (HEIGHT - 8);
