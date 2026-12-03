import './style/PriorityFilter.css';

export default function PriorityFilter({ visBareHoy, endreFilter }) {
  return (
    <nav className="prioritetsfilter" aria-label="Saksvisning">
      <button type="button" aria-pressed={!visBareHoy} onClick={() => endreFilter(false)}>
        Alle saker
      </button>
      <button type="button" aria-pressed={visBareHoy} onClick={() => endreFilter(true)}>
        Kun høy prioritet
      </button>
    </nav>
  );
}
