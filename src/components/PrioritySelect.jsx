export default function PrioritySelect({ prioritet, vedEndring, deaktivert }) {
  return (
    <label>
      Prioritet
      <select
        value={prioritet}
        onChange={(hendelse) => vedEndring(hendelse.target.value)}
        disabled={deaktivert}
      >
        <option>Lav</option>
        <option>Normal</option>
        <option>Høy</option>
      </select>
    </label>
  );
}
