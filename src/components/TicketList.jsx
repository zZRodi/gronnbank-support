import Ticket from './Ticket.jsx';
import './style/TicketList.css';

export default function TicketList({ saker, visBareHoy, oppdaterOversikt }) {
  // Start med alle saker. Filtrer lista når support velger høy prioritet.
  let synligeSaker = saker;
  if (visBareHoy) {
    synligeSaker = saker.filter((sak) => sak.prioritet === 'Høy');
  }

  return (
    <section className="saksoversikt panel" aria-labelledby="saksoversikt">
      <h2 id="saksoversikt">Saksoversikt</h2>

      {synligeSaker.length === 0 ? (
        <p role="status">
          {visBareHoy ? 'Ingen saker med høy prioritet.' : 'Ingen saker registrert ennå.'}
        </p>
      ) : (
        <ul className="saksoversikt-liste">
          {/* Bruk saksnummeret som fast nøkkel når listen endres. */}
          {synligeSaker.map((sak) => (
            <Ticket key={sak.id} sak={sak} oppdaterOversikt={oppdaterOversikt} />
          ))}
        </ul>
      )}
    </section>
  );
}
