export default function Placeholder({ title, owner, due, data = null }) {
  return (
    <section className="card placeholder">
      <h2>{title}</h2>
      <p>
        Coming soon. Owner: {owner}, due {due}.
      </p>
      {data === null && <p className="muted">Engine output not available yet.</p>}
    </section>
  );
}
