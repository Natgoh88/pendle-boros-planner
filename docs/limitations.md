# Limitations

Owner: Renee (list), Alger (shows it on the main page). Due Sun 13 Dec.

This text appears on the planner's main page, so keep each point to one line.

- Simulated funds only. Not financial advice.
- Market data is a snapshot from 13 Dec 2026 and will be out of date.
- The fixed rate shown is the quoted rate. A thin market may not let you trade your full size at that rate.
- Fees come out of the fixed rate. Taker fees grow with time to maturity, and settlement fees are charged every period.
- You can be liquidated before maturity even if you plan to hold.
- Maintenance margin rises when the mark rate moves against you.
- The liquidation fee is left out because we could not find the rate.
- If funding spikes, a short YU pays out of its Boros collateral while the gain sits in the exchange account.
- Boros can force-close a healthy position in extreme cases (auto-deleveraging).
- Boros reads funding from one exchange. Your own venue's funding may differ.
- Perp trading fees, perp liquidation and the gap between spot and perp prices are not modelled.
- Results are in ETH, so their USD value moves with the ETH price.
- The fixed rate ends at maturity. Rolling over happens at whatever rate the market offers then.
- Smart contract, oracle and admin risk are not priced in.
- The liquidation rate only looks for a move against you. Close to maturity, a move in your favour can also raise margin, and that case isn't checked.
