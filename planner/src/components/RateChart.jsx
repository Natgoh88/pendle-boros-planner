import { useEffect, useMemo, useRef, useState } from "react";
import { cushionAt, isNumber, niceStep } from "../model.js";
import { formatCollateral, formatPercent } from "../format.js";

const DAY = 86400;
const HISTORY_MAX = 70; // days of funding history in src/data/history-251.json
const PAD = { top: 14, right: 62, bottom: 26 };

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The value a step series holds at a given day, or null before it starts.
function valueAt(points, day) {
  let found = null;
  for (const p of points) {
    if (p.day > day) break;
    found = p.value;
  }
  return found;
}

function useWidth() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/**
 * Past and future on one axis. Left of entry: what the market and funding actually did, up to
 * the snapshot. Right of entry: the rate you lock, and the boundary where the position would be
 * liquidated on each remaining day. The point can be dragged anywhere on the right to test a
 * move; it drives the same two inputs as the stress test sliders.
 */
export default function RateChart({ inputs, boundary, canOpen, market, edited, onProbe }) {
  const [ref, { width, height }] = useWidth();
  const [zoom, setZoom] = useState("risk");
  const [hover, setHover] = useState(null);
  const [dragging, setDragging] = useState(false);
  const { side, rFix, rMark, T, TRem } = inputs;
  const unit = inputs.collateralUnit;
  const short = side !== "long";
  const { history, entryDate } = market;

  const series = useMemo(() => {
    if (!history) return null;
    const toDays = (rows) =>
      rows.map(([ts, value]) => ({ day: (ts - history.cutoff) / DAY, value }));
    return {
      implied: toDays(history.implied),
      funding: toDays(history.funding),
      trades: history.tradeHours.map((ts) => (ts - history.cutoff) / DAY),
    };
  }, [history]);

  // Without history, a sliver on the left keeps the starting point clear of the edge.
  const past = series ? clamp(Math.round(T * 0.8), 14, HISTORY_MAX) : T * 0.05;
  const plot = {
    left: 0,
    right: Math.max(1, width - PAD.right),
    top: PAD.top,
    bottom: Math.max(PAD.top + 1, height - PAD.bottom),
  };
  const x = (day) => plot.left + ((day + past) / (past + T)) * (plot.right - plot.left);
  const dayAt = (px) => ((px - plot.left) / (plot.right - plot.left)) * (past + T) - past;

  // ---------- Vertical range ----------
  const seen = series
    ? [...series.implied, ...series.funding].filter((p) => p.day >= -past).map((p) => p.value)
    : [];
  const values = [rFix, ...seen];
  if (zoom === "risk" && boundary.length > 0) values.push(boundary[0].rate);
  const spread = Math.max(Math.max(...values) - Math.min(...values), 0.02);
  // Leave room beyond the liquidation point, so the zone itself can be seen and dragged into.
  const room = (up) => (zoom === "risk" && boundary.length > 0 && up === short ? 0.42 : 0.1);
  // Stretch just far enough to reach the tested rate. No extra room, or the scale would keep
  // growing while the point is dragged along the edge.
  const reach = (pick, edge) => (zoom === "risk" ? pick(edge, rMark) : edge);
  const lo = reach(Math.min, Math.min(...values) - spread * room(false));
  const hi = reach(Math.max, Math.max(...values) + spread * room(true));
  const y = (rate) => plot.bottom - ((rate - lo) / (hi - lo)) * (plot.bottom - plot.top);
  const rateAt = (py) => lo + ((plot.bottom - py) / (plot.bottom - plot.top)) * (hi - lo);

  const step = niceStep((hi - lo) / Math.max(3, Math.round((plot.bottom - plot.top) / 58)));
  const yTicks = [];
  for (let k = Math.ceil(lo / step); k * step <= hi; k += 1) yTicks.push(k * step);
  const yDigits = step * 100 >= 1 && Number.isInteger(Number((step * 100).toFixed(6))) ? 0 : 1;

  const dayStep = [1, 2, 7, 14, 28, 56, 112].find(
    (s) => ((plot.right - plot.left) / (past + T)) * s >= 62,
  );
  const xTicks = [];
  if (dayStep) {
    const first = series ? Math.ceil(-past / dayStep) * dayStep : 0;
    for (let d = first; d <= T; d += dayStep) xTicks.push(d);
  }
  const dayLabel = (day) => {
    if (!entryDate) return `Day ${Math.round(day)}`;
    return dateFormat.format(new Date(entryDate + day * DAY * 1000));
  };

  // ---------- Paths ----------
  const stepPath = (points) => {
    let d = "";
    let last = null;
    for (const p of points) {
      if (p.day < -past) {
        last = p.value;
        continue;
      }
      if (d === "") {
        const start = last === null ? p.day : -past;
        d = `M${x(start).toFixed(1)},${y(last ?? p.value).toFixed(1)}`;
      }
      d += `H${x(p.day).toFixed(1)}V${y(p.value).toFixed(1)}`;
    }
    return d && `${d}H${x(0).toFixed(1)}`;
  };
  const line = boundary
    .map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${clampY(y(p.rate)).toFixed(1)}`)
    .join("");
  function clampY(py) {
    return clamp(py, -4000, 4000);
  }
  const edge = short ? -4000 : 4000;
  const area = boundary.length > 1 ? `${line}V${edge}H${x(0).toFixed(1)}Z` : "";

  // ---------- The draggable point ----------
  const probeDay = clamp(T - TRem, 0, T);
  const probe = { x: x(probeDay), y: y(rMark) };
  const moved = Math.abs(rMark - rFix) > 1e-9 || TRem !== T;
  const { pnl, cushion } = cushionAt(inputs, rMark);
  const liquidated = isNumber(cushion) && cushion < 0;
  const probeVisible = canOpen && probe.y >= plot.top - 1 && probe.y <= plot.bottom + 1;

  const locate = (e) => {
    const box = ref.current.getBoundingClientRect();
    return { px: e.clientX - box.left, py: e.clientY - box.top };
  };
  const moveProbe = ({ px, py }) => {
    const day = clamp(Math.round(dayAt(px)), 0, Math.max(0, T - 1));
    const rate = rateAt(clamp(py, plot.top, plot.bottom));
    onProbe(Number(rate.toFixed(4)), T - day);
  };
  const onPointerDown = (e) => {
    const at = locate(e);
    // The point starts on the entry line, so a grab just left of it still counts.
    const onPoint = probeVisible && Math.hypot(at.px - probe.x, at.py - probe.y) <= 24;
    if (!canOpen || at.px > plot.right || (dayAt(at.px) < 0 && !onPoint)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setHover(null);
    moveProbe(at);
  };
  const onPointerMove = (e) => {
    const at = locate(e);
    if (dragging) moveProbe(at);
    else setHover(at.px <= plot.right && at.py <= plot.bottom ? at : null);
  };
  const stop = () => setDragging(false);

  // ---------- Readout ----------
  const hoverDay = hover ? dayAt(hover.px) : null;
  const inPast = hoverDay !== null && hoverDay < 0;
  const readDay = inPast ? hoverDay : 0;
  const implied = series ? valueAt(series.implied, readDay) : null;
  const funding = series ? valueAt(series.funding, readDay) : null;
  const futureDay = hoverDay !== null && hoverDay >= 0 ? hoverDay : 0;
  const liqAt = boundary.length
    ? boundary.reduce((a, b) => (Math.abs(b.day - futureDay) < Math.abs(a.day - futureDay) ? b : a))
        .rate
    : null;

  const roomy = plot.right - x(0) > 220;
  const nearTag = (py) =>
    [rFix, ...(boundary.length > 0 ? [boundary[0].rate] : [])].some(
      (r) => Math.abs(y(r) - py) < 16,
    );
  const tag = (rate, cls, key) => {
    const py = y(rate);
    if (py < plot.top - 6 || py > plot.bottom + 6) return null;
    return (
      <g key={key} transform={`translate(${plot.right + 2},${py})`} className={`axis-tag ${cls}`}>
        <rect x="0" y="-9" width={PAD.right - 4} height="18" rx="2" />
        <text x={(PAD.right - 4) / 2} y="4" textAnchor="middle">
          {formatPercent(rate)}
        </text>
      </g>
    );
  };

  const boxWidth = 186;
  const boxLeft = probe.x + 14 + boxWidth > plot.right ? probe.x - boxWidth - 14 : probe.x + 14;
  const boxTop = clamp(probe.y - (short ? 74 : -14), plot.top + 2, plot.bottom - 64);

  return (
    <div className="rate-chart">
      <div className="chart-bar">
        <dl className="chart-legend">
          {series && (
            <>
              <div>
                <dt>
                  <i className="key key-implied" />
                  Boros rate
                </dt>
                <dd className="num">{isNumber(implied) ? formatPercent(implied) : "Not listed"}</dd>
              </div>
              <div>
                <dt>
                  <i className="key key-funding" />
                  Funding paid
                </dt>
                <dd className="num">{isNumber(funding) ? formatPercent(funding) : "--"}</dd>
              </div>
            </>
          )}
          <div>
            <dt>
              <i className="key key-fixed" />
              {short ? "Your fixed rate" : "Fixed rate you pay"}
            </dt>
            <dd className="num">{formatPercent(rFix)}</dd>
          </div>
          <div>
            <dt>
              <i className="key key-liq" />
              Liquidation
            </dt>
            <dd className="num">{isNumber(liqAt) ? formatPercent(liqAt) : "--"}</dd>
          </div>
        </dl>
        <div className="chart-zoom" role="group" aria-label="Chart range">
          <button type="button" aria-pressed={zoom === "risk"} onClick={() => setZoom("risk")}>
            Fit liquidation
          </button>
          <button type="button" aria-pressed={zoom === "rates"} onClick={() => setZoom("rates")}>
            Fit rates
          </button>
        </div>
      </div>

      <div className="chart-canvas" ref={ref}>
        {width > 0 && height > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`${
              series ? "Boros rate and funding history up to 13 Dec 2026, then the" : "The"
            } liquidation boundary to maturity. The stress test sliders below move the same point.`}
            className={dragging ? "is-dragging" : undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={stop}
            onPointerCancel={stop}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <clipPath id="plot-clip">
                <rect
                  x={plot.left}
                  y={plot.top}
                  width={plot.right - plot.left}
                  height={plot.bottom - plot.top}
                />
              </clipPath>
              <pattern
                id="hatch"
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line x1="0" y1="0" x2="0" y2="7" className="hatch-line" />
              </pattern>
            </defs>

            {yTicks.map((v) => (
              <g key={v}>
                <line className="grid" x1={plot.left} x2={plot.right} y1={y(v)} y2={y(v)} />
                {!nearTag(y(v)) && (
                  <text className="tick" x={plot.right + 10} y={y(v) + 4}>
                    {(v * 100).toFixed(yDigits).replace("-", "−")}%
                  </text>
                )}
              </g>
            ))}
            {xTicks.map((d) => (
              <g key={d}>
                <line className="grid" x1={x(d)} x2={x(d)} y1={plot.top} y2={plot.bottom} />
                {x(d) > 24 && x(d) < plot.right - 20 && (
                  <text className="tick" x={x(d)} y={height - 8} textAnchor="middle">
                    {dayLabel(d)}
                  </text>
                )}
              </g>
            ))}

            <g clipPath="url(#plot-clip)">
              <rect
                className="future"
                x={x(0)}
                y={plot.top}
                width={Math.max(0, plot.right - x(0))}
                height={plot.bottom - plot.top}
              />
              {area && (
                <>
                  <path d={area} className="liq-fill" />
                  <path d={area} fill="url(#hatch)" />
                  <path d={line} className="line line-liq" />
                </>
              )}
              {series && (
                <>
                  <path d={stepPath(series.funding)} className="line line-funding" />
                  <path d={stepPath(series.implied)} className="line line-implied" />
                  {series.trades
                    .filter((d) => d >= -past)
                    .map((d) => (
                      <circle
                        key={d}
                        className="trade"
                        cx={x(d)}
                        cy={y(valueAt(series.implied, d) ?? rFix)}
                        r="3"
                      />
                    ))}
                </>
              )}
              <line
                className="line line-fixed"
                x1={x(0)}
                x2={plot.right}
                y1={y(rFix)}
                y2={y(rFix)}
              />
            </g>

            {boundary.length > 0 && zoom === "risk" && roomy && (
              <text
                className="liq-label"
                x={x(0) + 10}
                y={short ? plot.top + 18 : plot.bottom - 26}
              >
                Liquidated
              </text>
            )}
            <line className="entry-line" x1={x(0)} x2={x(0)} y1={plot.top} y2={plot.bottom} />
            <text className="entry-label" x={x(0) + 7} y={plot.bottom - 8}>
              {entryDate && roomy ? "Entry, 13 Dec" : "Entry"}
            </text>
            <text className="entry-label" x={plot.right - 7} y={plot.bottom - 8} textAnchor="end">
              {entryDate && !edited && roomy
                ? `Maturity, ${market.maturity.slice(0, 6)}`
                : "Maturity"}
            </text>

            {tag(rFix, "tag-fixed", "fixed")}
            {boundary.length > 0 && tag(boundary[0].rate, "tag-liq", "liq")}

            {hover && !dragging && (
              <g className="crosshair">
                <line x1={hover.px} x2={hover.px} y1={plot.top} y2={plot.bottom} />
                <line x1={plot.left} x2={plot.right} y1={hover.py} y2={hover.py} />
                {tag(rateAt(hover.py), "tag-hover", "hover")}
                <g transform={`translate(${clamp(hover.px, 34, plot.right - 34)},${height - 12})`}>
                  <rect x="-34" y="-11" width="68" height="18" rx="2" />
                  <text y="3" textAnchor="middle">
                    {dayLabel(hoverDay)}
                  </text>
                </g>
              </g>
            )}

            {probeVisible && (
              <g className={liquidated ? "probe is-liquidated" : "probe"}>
                {moved && (
                  <line
                    x1={probe.x}
                    x2={probe.x}
                    y1={y(rFix)}
                    y2={probe.y}
                    className="probe-stem"
                  />
                )}
                <circle cx={probe.x} cy={probe.y} r="22" className="probe-hit" />
                <circle cx={probe.x} cy={probe.y} r="11" className="probe-halo" />
                <circle cx={probe.x} cy={probe.y} r="5.5" className="probe-dot" />
              </g>
            )}
          </svg>
        )}

        {probeVisible && width > 0 && (
          <div
            className={`probe-box ${liquidated ? "is-liquidated" : ""}`}
            style={{ left: Math.max(4, boxLeft), top: boxTop, width: boxWidth }}
          >
            {moved ? (
              <>
                <p className="probe-title">
                  <strong className="num">{formatPercent(rMark)}</strong>
                  <span>{TRem === 1 ? "1 day left" : `${TRem} days left`}</span>
                </p>
                <p>
                  <span>Paper P&amp;L</span>
                  <span className={pnl < 0 ? "num is-negative" : "num"}>
                    {formatCollateral(pnl, unit)}
                  </span>
                </p>
                <p>
                  <span>{liquidated ? "Short by" : "Cushion"}</span>
                  <span className={liquidated ? "num is-negative" : "num"}>
                    {isNumber(cushion) ? formatCollateral(Math.abs(cushion), unit) : "--"}
                  </span>
                </p>
              </>
            ) : (
              <p className="probe-hint">Drag this point to test a rate move</p>
            )}
          </div>
        )}
      </div>

      <p className="chart-note">
        {series ? (
          <>
            Dots mark the hours Boros traded: only {history.tradeHours.length} of the first{" "}
            {history.hoursListed} since this market opened, so the quoted rate may not hold for a
            bigger trade. Funding is what was actually paid, not the live estimate above. From
            Boros&apos;s public API, cut off at the 13 Dec snapshot.
          </>
        ) : (
          "The spec example uses made-up inputs, so there is no market history to show."
        )}
      </p>
    </div>
  );
}
