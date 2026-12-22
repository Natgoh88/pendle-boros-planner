/**
 * A slim bar pinned to the bottom of small screens, so the answer stays in view while you
 * scroll through the inputs. Hidden while the answer card itself is on screen.
 */
export default function SummaryBar({ visible, lockIn, liquidation, risky, below, onJump }) {
  return (
    <div className={visible ? "summary-bar is-visible" : "summary-bar"} aria-hidden={!visible}>
      <button type="button" className="summary-inner" onClick={onJump} tabIndex={visible ? 0 : -1}>
        <span>
          <span className="summary-label">Lock in</span>
          <span className="num summary-value">{lockIn}</span>
        </span>
        <span>
          <span className="summary-label">Liquidated at</span>
          <span className={risky ? "num summary-value is-risk" : "num summary-value"}>
            {liquidation}
          </span>
        </span>
        <span className="summary-go">See result {below ? "↓" : "↑"}</span>
      </button>
    </div>
  );
}
