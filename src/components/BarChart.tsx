import { pkr } from '../lib/format';
import type { DayPoint } from '../lib/tracker';

export function BarChart({ points }: { points: DayPoint[] }) {
  const max = Math.max(1, ...points.map((p) => p.revenue));
  const w = 100 / points.length;
  return (
    <div className="chart">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Sales per day">
        {points.map((p, i) => {
          const h = (p.revenue / max) * 38;
          return (
            <rect key={p.date} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={h} rx={0.4} className="bar">
              <title>{`${p.date}: ${pkr(p.revenue)}, ${p.units} units`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="chart-axis">
        <span>{points[0]?.date}</span>
        <span>Highest day {pkr(max)}</span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  );
}
