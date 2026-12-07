import './style/PriorityFilter.css';

// Knappene endrer filtervalget i App. aria-pressed forteller hvilket valg som er aktivt.
export default function PriorityFilter({ showHighPriorityOnly, onFilterChange }) {
  return (
    <nav className="priority-filter" aria-label="Saksvisning">
      <button type="button" aria-pressed={!showHighPriorityOnly} onClick={() => onFilterChange(false)}> {/*Viser alle saker*/}
        Alle saker
      </button>
      <button type="button" aria-pressed={showHighPriorityOnly} onClick={() => onFilterChange(true)}> {/*Viser bare saker med høy prioritet*/}
        Kun høy prioritet
      </button>
    </nav>
  );
}
