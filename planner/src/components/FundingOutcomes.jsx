import * as engine from "../engine/boros.js";
import { formatCollateral, formatPercent } from "../format.js";
import HedgeChart from "./HedgeChart.jsx";

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

function safe(fn) {
  try {
    const v = fn();
    return isNumber(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * What the hedge pays under different average funding rates, in the same shape as the
 * research note's worked example. All figures come from engine functions:
 * the Boros leg is totalSettlement, the perp leg is fixedLeg minus the Boros leg (the floating
 * legs cancel), and fees are fixedLeg minus netLockedIn.
 */
export default function FundingOutcomes({ inputs }) {
  const unit = inputs.collateralUnit || "ETH";
  const { side, N, rFix, rFloat, T, h, fT, fS, E } = inputs;
  const short = side !== "long";
  const n = safe(() => engine.settlementCount(T, h));
  const fixedLeg = safe(() => engine.fixedLeg({ N, rFix, T }));
  const net = safe(() => engine.netLockedIn({ N, rFix, fT, fS, E, T }));
  const fees = isNumber(fixedLeg) && isNumber(net) ? fixedLeg - net : null;

  const rates = [
    { label: "Dries up", rate: 0 },
    { label: "Turns negative", rate: -0.05 },
    { label: "Stays where it is", rate: rFloat, now: true },
    { label: "Spikes", rate: 0.3 },
  ].filter((row, i, all) => all.findIndex((r) => r.rate === row.rate) === i);

  const outcome = (rate) => {
    const boros = isNumber(n)
      ? safe(() => engine.totalSettlement({ side, N, rFix, rFloatPath: Array(n).fill(rate), h }))
      : null;
    const perp = short && isNumber(fixedLeg) && isNumber(boros) ? fixedLeg - boros : null;
    const total = short
      ? isNumber(perp) && isNumber(boros) && isNumber(fees)
        ? perp + boros - fees
        : null
      : isNumber(boros) && isNumber(fees)
        ? boros - fees
        : null;
    return { boros, perp, total };
  };
  const rows = rates.map((row) => ({ ...row, ...outcome(row.rate) }));

  const cell = (v) => (
    <td className={isNumber(v) && v < 0 ? "num is-negative" : "num"}>
      {isNumber(v) ? formatCollateral(v, unit) : "--"}
    </td>
  );

  return (
    <section className="panel" aria-labelledby="outcomes-heading">
      <h2 id="outcomes-heading">What the hedge does to your income over {T} days</h2>
      <p className="panel-sub">
        {short
          ? "Without Boros, Alex's income rises and falls with funding. With the short YU, the Boros leg offsets it and the total stays put."
          : "A long YU pays the fixed rate and receives funding, so the result depends on where funding averages."}
      </p>
      <div className="split">
        <HedgeChart outcome={outcome} short={short} unit={unit} fundingNow={rFloat} />
        <div>
          <div className="table-wrap">
            <table className="data-table outcomes">
              <thead>
                <tr>
                  <th scope="col">Funding averages</th>
                  {short && (
                    <th scope="col" className="num">
                      Without Boros
                      <span className="th-sub">perp funding only</span>
                    </th>
                  )}
                  <th scope="col" className="num">
                    Boros pays you
                    <span className="th-sub">{short ? "short YU leg" : "long YU leg"}</span>
                  </th>
                  <th scope="col" className="num">
                    {short ? "With Boros" : "Net result"}
                    <span className="th-sub">after Boros fees</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className={row.now ? "is-highlight" : undefined}>
                    <th scope="row">
                      <span className="num">{formatPercent(row.rate)}</span>{" "}
                      <span className="row-sub">{row.label}</span>
                    </th>
                    {short && cell(row.perp)}
                    {cell(row.boros)}
                    {cell(row.total)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="footnote">
            Assumes the exchange pays the same funding Boros reads, on the same size, held to
            maturity. Perp trading fees are left out.
          </p>
        </div>
      </div>
    </section>
  );
}
