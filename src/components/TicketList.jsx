import { useState } from 'react';
import Ticket from './Ticket.jsx';
import PriorityFilter from './PriorityFilter.jsx';
import './style/TicketList.css';

export default function TicketList({ saker, oppdaterOversikt }) {
  const [bareHoyPrioritet, setBareHoyPrioritet] = useState(false);

  // Filteret endrer bare hvilke saker som vises. Alle sakene beholdes i listen.
  const synligeSaker = bareHoyPrioritet
    ? saker.filter((sak) => sak.prioritet === 'Høy')
    : saker;

  return (
    <section className="saksoversikt panel" aria-labelledby="saksoversikt">
      <h2 id="saksoversikt">Saksoversikt</h2>
      <PriorityFilter bareHoyPrioritet={bareHoyPrioritet} vedEndring={setBareHoyPrioritet} />

      {synligeSaker.length === 0 ? (
        <p role="status">
          {bareHoyPrioritet ? 'Ingen saker med høy prioritet.' : 'Ingen saker registrert ennå.'}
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
