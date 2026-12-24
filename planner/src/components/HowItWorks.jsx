import { useEffect, useRef } from "react";

/** Alex's story in three steps, for someone who has never seen Boros. */
export default function HowItWorks({ open, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="how"
      aria-labelledby="how-heading"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="how-body">
        <div className="block-head">
          <h2 id="how-heading">How a Boros hedge works</h2>
          <button type="button" className="text-button" onClick={onClose}>
            Close
          </button>
        </div>
        <svg
          viewBox="0 0 560 150"
          className="flow"
          role="img"
          aria-label="The exchange pays Alex funding. Alex passes that funding to Boros and receives a fixed rate back."
        >
          <defs>
            <marker
              id="tip"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0 8 4 0 8z" className="flow-tip" />
            </marker>
          </defs>
          <g className="flow-node">
            <rect x="1" y="45" width="120" height="60" rx="5" />
            <text x="61" y="71">
              Exchange
            </text>
            <text x="61" y="89" className="flow-sub">
              short 10 ETH perp
            </text>
          </g>
          <g className="flow-node is-alex">
            <rect x="220" y="45" width="120" height="60" rx="5" />
            <text x="280" y="71">
              Alex
            </text>
            <text x="280" y="89" className="flow-sub">
              holds 10 ETH
            </text>
          </g>
          <g className="flow-node">
            <rect x="439" y="45" width="120" height="60" rx="5" />
            <text x="499" y="71">
              Boros
            </text>
            <text x="499" y="89" className="flow-sub">
              short 10 YU
            </text>
          </g>
          <path d="M125 75H214" className="flow-line is-funding" markerEnd="url(#tip)" />
          <text x="170" y="64" className="flow-text">
            funding
          </text>
          <path d="M344 60H433" className="flow-line is-funding" markerEnd="url(#tip)" />
          <text x="389" y="49" className="flow-text">
            funding
          </text>
          <path d="M435 91H346" className="flow-line is-fixed" markerEnd="url(#tip)" />
          <text x="389" y="111" className="flow-text">
            fixed rate
          </text>
        </svg>
        <p>
          A <strong>perp</strong> is a futures contract that never expires. To keep its price close
          to ETH, one side pays the other a small amount called funding. <strong>1 YU</strong> is
          the funding on 1 ETH of that perp until the Boros market matures.
        </p>
        <ol>
          <li>
            <strong>Alex earns funding, but it keeps changing.</strong> Holding 10 ETH and shorting
            10 ETH of the perp cancels out the price. What is left is the funding rate, which resets
            every 8 hours and can go negative.
          </li>
          <li>
            <strong>Shorting 10 YU on Boros swaps it for a fixed rate.</strong> The funding coming
            in from the exchange goes straight out to Boros, and Boros pays the fixed rate back
            until maturity.
          </li>
          <li>
            <strong>The catch is collateral.</strong> Boros values the position at its current
            market rate, not the rate Alex locked in. If that rate climbs far enough, Alex can be
            liquidated before maturity, even though the hedge was working.
          </li>
        </ol>
        <p>
          The chart shows how far away that point is. Drag the white point to see what a rate move
          does to the position.
        </p>
      </div>
    </dialog>
  );
}
