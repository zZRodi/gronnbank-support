import './style/PriorityFilter.css'; // Load styles for the filter menu.

export default function PriorityFilter({ showHighPriorityOnly, onFilterChange }) { // Receive the current filter state and the callback that updates it.
  return ( // Return the menu markup.
    <nav className="priority-filter" aria-label="Saksvisning">{/* Give the navigation an accessible name. */}
      <button type="button" aria-pressed={!showHighPriorityOnly} onClick={() => onFilterChange(false)}>{/* Show all tickets on click and expose the active state to assistive technology. */}
        Alle saker{/* Display the label for the full list. */}
      </button>{/* Close the all-tickets button. */}
      <button type="button" aria-pressed={showHighPriorityOnly} onClick={() => onFilterChange(true)}>{/* Enable the high-priority filter on click and expose its active state. */}
        Kun høy prioritet{/* Display the label for high-priority tickets. */}
      </button>{/* Close the high-priority button. */}
    </nav> // Close the navigation.
  ); // End the JSX return expression.
} // End the filter component.
