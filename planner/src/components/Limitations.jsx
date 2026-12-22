import { LIMITATIONS } from "../limitations.js";

export default function Limitations() {
  return (
    <section className="panel" aria-labelledby="limitations-heading">
      <h2 id="limitations-heading">What the planner leaves out</h2>
      <ol className="limit-list">
        {LIMITATIONS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    </section>
  );
}
