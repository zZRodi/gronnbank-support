// Viser prioritetsvalgene og sender den nye verdien tilbake til redigeringsskjemaet.
export default function PrioritySelect({ priority, onChange, disabled }) {
  return (
    <label>
      Prioritet
      <select
        value={priority}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        <option>Lav</option>
        <option>Normal</option>
        <option>Høy</option>
      </select>
    </label>
  );
}
