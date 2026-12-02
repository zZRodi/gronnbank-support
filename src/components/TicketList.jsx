import Ticket from './Ticket.jsx';
import './style/TicketList.css';

export default function TicketList({ saker, oppdaterOversikt }) {
  return (
    <section className="saksoversikt panel" aria-labelledby="saksoversikt">
      <h2 id="saksoversikt">Saksoversikt</h2>
      {saker.length === 0 ? (
        <p>Ingen saker registrert ennå.</p>
      ) : (
        <ul className="saksoversikt-liste">
          {/* Hver sak får sin egen komponent. ID-en er en fast nøkkel for React. */}
          {saker.map((sak) => (
            <Ticket key={sak.id} sak={sak} oppdaterOversikt={oppdaterOversikt} />
          ))}
        </ul>
      )}
    </section>
  );
}
