import './style/PriorityFilter.css';

export default function PriorityFilter({ bareHoyPrioritet, vedEndring }) {
  return (
    <label className="prioritetsfilter">
      <input
        type="checkbox"
        checked={bareHoyPrioritet}
        onChange={(hendelse) => vedEndring(hendelse.target.checked)}
      />
      Kun høy prioritet
    </label>
  );
}
