import { useEffect, useRef, useState } from "react";
import { isNumber, niceStep } from "../model.js";
import { formatCollateral, formatPercent } from "../format.js";

const HEIGHT = 270;
const PAD = { top: 30, right: 16, bottom: 34, left: 58 };
const MIN = -0.1;
const MAX = 0.3;

/**
 * Income over the term against average funding, with and without the hedge. `outcome` returns the
 * engine's figures for one funding rate; both lines are straight, so the two ends are enough.
 */
export default function HedgeChart({ outcome, short, unit, fundingNow }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ends = [outcome(MIN), outcome(MAX)];
  const lines = [
    short && { id: "without", label: "Without Boros", pick: (o) => o.perp },
    { id: "with", label: short ? "With Boros" : "Long YU", pick: (o) => o.total },
  ].filter(Boolean);
  const values = ends.flatMap((o) => lines.map((l) => l.pick(o)));
  if (!values.every(isNumber)) return null;

  const top = Math.max(...values, 0);
  const bottom = Math.min(...values, 0);
  const step = niceStep((top - bottom || 1) / 5);
  const lo = Math.floor(bottom / step) * step;
  const hi = Math.ceil(top / step) * step;
  const x = (r) => PAD.left + ((r - MIN) / (MAX - MIN)) * (width - PAD.left - PAD.right);
  const y = (v) => HEIGHT - PAD.bottom - ((v - lo) / (hi - lo)) * (HEIGHT - PAD.top - PAD.bottom);
  const ticks = [];
  for (let k = Math.round(lo / step); k * step <= hi + step / 1e6; k += 1) ticks.push(k * step);
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));

  const at = hover ?? fundingNow;
  const inRange = at >= MIN && at <= MAX;
  const now = outcome(at);

  return (
    <div className="hedge-chart" ref={ref}>
      <dl className="chart-legend">
        <div>
          <dt>Funding averages</dt>
          <dd className="num">{formatPercent(at)}</dd>
        </div>
        {lines.map((l) => (
          <div key={l.id}>
            <dt>
              <i className={`key key-${l.id}`} />
              {l.label}
            </dt>
            <dd className="num">{formatCollateral(l.pick(now), unit)}</dd>
          </div>
        ))}
      </dl>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label="Income over the term against average funding. The table beside it has the same figures."
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
            const r = MIN + ((px - PAD.left) / (width - PAD.left - PAD.right)) * (MAX - MIN);
            setHover(r >= MIN && r <= MAX ? Number(r.toFixed(3)) : null);
          }}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line
                className={Math.abs(v) < step / 1e6 ? "grid is-zero" : "grid"}
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(v)}
                y2={y(v)}
              />
              <text className="tick" x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
                {v.toFixed(digits).replace("-", "−")}
              </text>
            </g>
          ))}
          {[-0.1, 0, 0.1, 0.2, 0.3].map((r) => (
            <text
              key={r}
              className="tick"
              x={x(r)}
              y={HEIGHT - 12}
              textAnchor={r === MAX ? "end" : "middle"}
            >
              {(r * 100).toFixed(0).replace("-", "−")}%
            </text>
          ))}
          <text className="tick" x={PAD.left} y={14}>
            {unit} over the term
          </text>
          {lines.map((l) => (
            <line
              key={l.id}
              className={`line line-${l.id}`}
              x1={x(MIN)}
              x2={x(MAX)}
              y1={y(l.pick(ends[0]))}
              y2={y(l.pick(ends[1]))}
            />
          ))}
          {inRange && (
            <>
              <line
                className="probe-stem"
                x1={x(at)}
                x2={x(at)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
              />
              {lines.map((l) => (
                <circle
                  key={l.id}
                  className={`dot dot-${l.id}`}
                  cx={x(at)}
                  cy={y(l.pick(now))}
                  r="4.5"
                />
              ))}
            </>
          )}
        </svg>
      )}
    </div>
  );
}
