import {
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
  ResponsiveContainer,
} from "recharts";

// Same colours as the rate chart, checked for colour-blind separation on the dark surface.
const LINE_COLORS = ["#3fae9c", "#6079ff", "#d770c4"];
const RISK = "#e8685f";
const AXIS_TICK = {
  fontSize: 11,
  fill: "#8ea2c6",
};

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

function formatTooltipValue(value, unit) {
  if (!isNumber(value)) return "--";
  return `${value.toFixed(5)} ${unit}`;
}

/**
 * How far each funding path stays above liquidation over the term. Zero is the liquidation
 * line; the first day a path drops below it is marked.
 *
 * @param {object} [inputs] - Inputs, including collateralUnit (defaults to "ETH").
 * @param {Array<Object<string, any>>} [seriesData] - Rows shaped like { label: day, [seriesKey]: value }.
 * @param {Array<{ id: string, label?: string, color?: string, dashed?: boolean }>} [scenarios] - Series to draw.
 * @param {Array<{ id: string, day: number, value: number }>} [crossings] - First liquidation per series.
 * @param {number|null} [liquidationPnl] - Constant level for the liquidation reference line.
 * @param {string} [title] - Panel title.
 * @param {string} [subtitle] - One line under the title.
 * @param {import("react").ReactNode} [summary] - Plain-English takeaway shown above the chart.
 */
export default function CumulativePnlChart({
  inputs = {},
  seriesData = [],
  scenarios = [],
  crossings = [],
  liquidationPnl = null,
  title = "Cushion over the term",
  subtitle = null,
  summary = null,
}) {
  const unit = inputs?.collateralUnit || "ETH";
  const hasSeries =
    Array.isArray(seriesData) &&
    seriesData.length > 0 &&
    Array.isArray(scenarios) &&
    scenarios.length > 0;

  // Fit the axis to the data (and the liquidation line), not to zero-to-max.
  const values = hasSeries
    ? seriesData.flatMap((row) => scenarios.map((s) => row[s.id]).filter(isNumber))
    : [];
  if (isNumber(liquidationPnl)) values.push(liquidationPnl);
  const lo = values.length ? Math.min(...values) : 0;
  const hi = values.length ? Math.max(...values) : 1;
  // Round the axis out to a clean step (1, 2 or 5 times a power of ten) so ticks are even.
  const raw = Math.max((hi - lo) / 5, 0.0005);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const domain = [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
  const ticks = [];
  for (let v = domain[0]; v <= domain[1] + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  const digits = Math.max(0, -Math.floor(Math.log10(step)));

  const colorOf = (id) => {
    const i = scenarios.findIndex((s) => s.id === id);
    return scenarios[i]?.color ?? LINE_COLORS[i % LINE_COLORS.length];
  };

  return (
    <section className="panel" aria-labelledby="cumulative-pnl-heading">
      <h2 id="cumulative-pnl-heading">
        {title}, in {unit}
      </h2>
      {subtitle && <p className="panel-sub">{subtitle}</p>}
      {summary && <p className="chart-summary">{summary}</p>}

      {!hasSeries ? (
        <div className="empty-chart" role="status">
          <p className="empty-title">No chart for these inputs</p>
          <p>Check the inputs. The chart needs a whole number of settlements to maturity.</p>
        </div>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={seriesData} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="#18213a" vertical={false} />
              <XAxis
                dataKey="label"
                type="number"
                domain={[0, "dataMax"]}
                allowDecimals={false}
                tickCount={8}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#2b3b55" }}
                label={{
                  value: "days from entry",
                  position: "insideBottomRight",
                  offset: -4,
                  fontSize: 11,
                  fill: "#8ea2c6",
                }}
              />
              <YAxis
                domain={domain}
                ticks={ticks}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => (isNumber(v) ? v.toFixed(digits) : "")}
                width={58}
              />
              <Tooltip
                formatter={(val) => formatTooltipValue(val, unit)}
                labelFormatter={(label) => `Day ${label}`}
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 5,
                  border: "1px solid #3a4c6e",
                  background: "#121a2c",
                  color: "#ffffff",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" />
              {isNumber(liquidationPnl) && (
                <ReferenceLine
                  y={liquidationPnl}
                  stroke={RISK}
                  strokeDasharray="5 4"
                  label={{
                    value: "Liquidation",
                    position: "insideTopLeft",
                    fontSize: 11,
                    fill: RISK,
                  }}
                />
              )}
              {scenarios.map((scenario, idx) => {
                const key = scenario.id ?? scenario.key ?? `scenario_${idx}`;
                return (
                  <Line
                    key={key}
                    type="linear"
                    dataKey={key}
                    name={scenario.label ?? key}
                    stroke={colorOf(key)}
                    strokeWidth={scenario.dashed ? 1.5 : 2}
                    strokeDasharray={scenario.dashed ? "5 4" : undefined}
                    dot={false}
                    isAnimationActive={false}
                    connectNulls={false}
                  />
                );
              })}
              {crossings.map((c) => (
                <ReferenceDot
                  key={c.id}
                  x={c.day}
                  y={c.value}
                  r={5}
                  fill="#090d18"
                  stroke={RISK}
                  strokeWidth={2}
                  label={{
                    value: `Liquidated, day ${c.day}`,
                    position: "top",
                    fontSize: 11,
                    fill: RISK,
                  }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
