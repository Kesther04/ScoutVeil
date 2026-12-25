import { useState, type PointerEvent, type ReactElement } from "react";
import { formatDate } from "../../../../shared/utils/formatDate";
import type { ReviewTrendPoint } from "../../types";
import { toPercent } from "./sentiment";

const WIDTH = 480;
const HEIGHT = 120;
const PADDING = { top: 8, right: 8, bottom: 8, left: 54 };

/** 30-day average sentiment, one point a week. */
export default function ReviewTrendChart({
  trend,
}: {
  trend: ReviewTrendPoint[];
}): ReactElement | null {
  const [active, setActive] = useState<number | null>(null);
  const points = trend.map(({ sentiment }, index) => ({
    x:
      PADDING.left +
      (index / Math.max(1, trend.length - 1)) * (WIDTH - PADDING.left - PADDING.right),
    y: sentiment === null ? null : toY(toPercent(sentiment)),
  }));
  const known = trend.filter(({ sentiment }) => sentiment !== null);
  // One point is a number, not a trend
  if (known.length < 2) return null;

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    const nearest = points.reduce(
      (best, point, index) => (Math.abs(point.x - x) < Math.abs(points[best].x - x) ? index : best),
      0
    );
    setActive(nearest);
  };
  const current = active === null ? null : { ...trend[active], ...points[active] };
  const first = known[0];
  const last = known[known.length - 1];

  return (
    <figure>
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label={`Sentiment went from ${toPercent(first.sentiment!)}% to ${toPercent(last.sentiment!)}% between ${formatDate(first.date)} and ${formatDate(last.date)}`}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
        >
          {[0, 50, 100].map((percent) => (
            <g key={percent}>
              <line
                vectorEffect="non-scaling-stroke"
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={toY(percent)}
                y2={toY(percent)}
                stroke="#ffffff"
                strokeOpacity={0.08}
              />
              <text
                x={PADDING.left - 8}
                y={toY(percent) + 4}
                textAnchor="end"
                className="text-[17px] sm:text-[12px]"
                fill="#94A3B8"
              >
                {percent}%
              </text>
            </g>
          ))}
          <path
            vectorEffect="non-scaling-stroke"
            d={toPath(points)}
            fill="none"
            stroke="#E8A64A"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {current && (
            <line
              vectorEffect="non-scaling-stroke"
              x1={current.x}
              x2={current.x}
              y1={PADDING.top}
              y2={HEIGHT - PADDING.bottom}
              stroke="#94A3B8"
              strokeOpacity={0.5}
            />
          )}
          {current?.y != null && (
            <circle
              cx={current.x}
              cy={current.y}
              r={4.5}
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
            {current.sentiment === null
              ? "No reviews"
              : `${toPercent(current.sentiment)}% positive, ${current.reviews} review${current.reviews === 1 ? "" : "s"}`}
            <span className="text-[#94A3B8]"> · {formatDate(current.date)}</span>
          </div>
        )}
      </div>
      <figcaption className="text-xs text-[#94A3B8] mt-1">
        Average sentiment over the 30 days before each point, last {trend.length} weeks
      </figcaption>
    </figure>
  );
}

const toY = (percent: number) =>
  PADDING.top + (1 - percent / 100) * (HEIGHT - PADDING.top - PADDING.bottom);

/** Starts a new line after every gap. */
function toPath(points: { x: number; y: number | null }[]): string {
  return points
    .map(({ x, y }, index) =>
      y === null ? "" : `${index > 0 && points[index - 1].y !== null ? "L" : "M"}${x} ${y}`
    )
    .join(" ");
}
