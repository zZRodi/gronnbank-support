import Ticket from './Ticket.jsx'; // Import the component that displays one ticket.
import './style/TicketList.css'; // Load the ticket-list styles.

export default function TicketList({ tickets, showHighPriorityOnly, updateTicketList }) { // Receive the tickets, current filter, and list-update callback.
  // Use the full list by default and derive a filtered view when requested.
  let visibleTickets = tickets; // Begin with every ticket.
  if (showHighPriorityOnly) { // Check whether the high-priority filter is on.
    visibleTickets = tickets.filter((ticket) => ticket.prioritet === 'Høy'); // Keep high-priority tickets regardless of their status.
  } // End the filter check.

  return ( // Return the ticket overview markup.
    <section className="ticket-overview panel" aria-labelledby="ticket-overview">{/* Start a section named by its heading. */}
      <h2 id="ticket-overview">Saksoversikt</h2>{/* Display the overview heading. */}

      {visibleTickets.length === 0 ? ( // Check whether the visible list is empty.
        <p role="status">{/* Open an accessible status message. */}
          {showHighPriorityOnly ? 'Ingen saker med høy prioritet.' : 'Ingen saker registrert ennå.'}{/* Explain whether the filter or the entire list is empty. */}
        </p> // Close the status message.
      ) : ( // Render a list when visible tickets exist.
        <ul className="ticket-list-items">{/* Open the unordered list. */}
          {/* Keys let React track the same ticket when the visible list changes. */}
          {visibleTickets.map((ticket) => ( // Map each visible ticket to a component.
            <Ticket key={ticket.id} ticket={ticket} updateTicketList={updateTicketList} /> // Give each component its ticket data, stable ID, and update callback.
          ))}{/* End the mapping expression. */}
        </ul> // Close the list.
      )}{/* End the conditional rendering expression. */}
    </section> // Close the ticket overview.
  ); // End the JSX return expression.
} // End the list component.
