import {
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";

// Muted, distinguishable series colours that sit with the page palette.
const LINE_COLORS = ["#0b6b4f", "#2f5d8a", "#b5651d", "#7a4f9e", "#5f6b76", "#9c3d54"];
const AXIS_TICK = {
  fontSize: 11,
  fontFamily: "IBM Plex Mono, ui-monospace, monospace",
  fill: "#5b6470",
};

function formatCollateralTick(value) {
  if (typeof value !== "number" || Number.isNaN(value)) return "";
  return value.toFixed(3);
}

function formatTooltipValue(value, unit) {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${value.toFixed(5)} ${unit}`;
}

/**
 * Collateral balance over the term for each funding path, with the liquidation level.
 *
 * @param {object} [inputs] - Inputs, including collateralUnit (defaults to "ETH").
 * @param {Array<Object<string, any>>} [seriesData] - Rows shaped like { label, [seriesKey]: value }.
 * @param {Array<{ id: string, label?: string, color?: string, dashed?: boolean }>} [scenarios] - Series to draw.
 * @param {number|null} [liquidationPnl] - Optional constant level for a reference line.
 * @param {string} [title] - Panel title.
 * @param {string} [subtitle] - One line under the title.
 */
export default function CumulativePnlChart({
  inputs = {},
  seriesData = [],
  scenarios = [],
  liquidationPnl = null,
  title = "Collateral over the term",
  subtitle = null,
}) {
  const unit = inputs?.collateralUnit || "ETH";
  const hasSeries =
    Array.isArray(seriesData) &&
    seriesData.length > 0 &&
    Array.isArray(scenarios) &&
    scenarios.length > 0;

  return (
    <section className="panel" aria-labelledby="cumulative-pnl-heading">
      <div className="panel-head">
        <h2 id="cumulative-pnl-heading">{title}</h2>
        <span className="panel-sub">{unit}</span>
      </div>
      {subtitle && <p className="panel-sub">{subtitle}</p>}

      {!hasSeries ? (
        <div className="empty-chart" role="status">
          <p className="empty-title">No chart for these inputs</p>
          <p>Check the inputs. The chart needs a whole number of settlements to maturity.</p>
        </div>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={seriesData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#e7e9e4" vertical={false} />
              <XAxis
                dataKey="label"
                type="number"
                domain={[0, "dataMax"]}
                allowDecimals={false}
                tickCount={8}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "#d5d8d2" }}
                label={{
                  value: "days from entry",
                  position: "insideBottomRight",
                  offset: -2,
                  fontSize: 11,
                  fill: "#8b939b",
                }}
              />
              <YAxis
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatCollateralTick}
                width={52}
              />
              <Tooltip
                formatter={(val) => formatTooltipValue(val, unit)}
                labelFormatter={(label) => `Day ${label}`}
                contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: "#e3e4df" }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" />
              {typeof liquidationPnl === "number" && !Number.isNaN(liquidationPnl) && (
                <ReferenceLine
                  y={liquidationPnl}
                  stroke="#b42318"
                  strokeDasharray="4 4"
                  label={{ value: "Liquidation", position: "insideTopRight", fontSize: 11 }}
                />
              )}
              {scenarios.map((scenario, idx) => {
                const key = scenario.id ?? scenario.key ?? `scenario_${idx}`;
                const stroke = scenario.color ?? LINE_COLORS[idx % LINE_COLORS.length];
                return (
                  <Line
                    key={key}
                    type="linear"
                    dataKey={key}
                    name={scenario.label ?? key}
                    stroke={stroke}
                    strokeWidth={scenario.dashed ? 1.5 : 2}
                    strokeDasharray={scenario.dashed ? "5 4" : undefined}
                    dot={false}
                    isAnimationActive={false}
                    connectNulls={false}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
