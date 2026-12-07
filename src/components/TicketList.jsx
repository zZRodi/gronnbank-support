import Ticket from './Ticket.jsx';
import './style/TicketList.css';

export default function TicketList({ tickets, showHighPriorityOnly, updateTicketList }) {
  // Filtrerer lista i React uten å endre de lagrede sakene eller sende et nytt API-kall.
  let visibleTickets = tickets;
  if (showHighPriorityOnly) {
    visibleTickets = tickets.filter((ticket) => ticket.prioritet === 'Høy');
  }

  return (
    <section className="ticket-overview panel" aria-labelledby="ticket-overview">
      <h2 id="ticket-overview">Saksoversikt</h2>

      {visibleTickets.length === 0 ? (
        <p role="status">
          {showHighPriorityOnly ? 'Ingen saker med høy prioritet.' : 'Ingen saker registrert ennå.'}
        </p>
      ) : (
        <ul className="ticket-list-items">
          {visibleTickets.map((ticket) => (
            <Ticket key={ticket.id} ticket={ticket} updateTicketList={updateTicketList} />
          ))}
        </ul>
      )}
    </section>
  );
}
