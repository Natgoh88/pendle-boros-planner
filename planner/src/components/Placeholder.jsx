export default function Placeholder({ title, owner, due }) {
  return (
    <section className="card placeholder">
      <h2>{title}</h2>
      <p>
        Coming soon. Owner: {owner}, due {due}.
      </p>
    </section>
  );
}
