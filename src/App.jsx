import { useEffect, useState } from 'react';
import PageHeader from './components/PageHeader.jsx';
import PriorityFilter from './components/PriorityFilter.jsx';
import NewTicketForm from './components/NewTicketForm.jsx';
import TicketList from './components/TicketList.jsx';
import './App.css';

export default function App() {
  // App holder på sakslista, tilgang, lastestatus, feilmelding og filtervalg.
  const [tickets, setTickets] = useState([]);
  const [hasSupportAccess, setHasSupportAccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showHighPriorityOnly, setShowHighPriorityOnly] = useState(false);

  // Henter sakslista og sjekker supporttilgangen når siden åpnes. Kallet avbrytes hvis komponenten fjernes.
  useEffect(() => {
    const controller = new AbortController(); //lager et objekt som lar deg avbryte hentingen av sakslista.

    async function loadTickets() { 
      try { //samler koden som kan kaste en feil, og håndterer feilen i catch-blokken.
        const response = await fetch('/api/saker', { signal: controller.signal });
        if (response.status === 403) return; //statuskode
        if (!response.ok) throw new Error('Henting feilet');

        const data = await response.json(); //gjør om responsen til et JavaScript-objekt.
        if (!controller.signal.aborted) {
          setHasSupportAccess(true);
          setTickets(data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoadError('Kunne ikke hente saker. Last inn siden på nytt for å prøve igjen.');
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadTickets();
    return () => controller.abort();
  }, []);

  // Legger den nye saken øverst i sakslista når supportvisningen er aktiv.
  function addTicket(ticket) {
    if (hasSupportAccess) setTickets((previousTickets) => [ticket, ...previousTickets]);
  }

  // Erstatter saken med samme ID med den oppdaterte saken fra API-et.
  function updateTicketList(updatedTicket) {
    setTickets((previousTickets) => previousTickets.map((ticket) => {
      return ticket.id === updatedTicket.id ? updatedTicket : ticket;
    }));
  }

  // Viser skjemaet for alle og saksoversikten med filter bare for support.
  return (
    <main className="app">
      <PageHeader>
        {hasSupportAccess && (
          <PriorityFilter showHighPriorityOnly={showHighPriorityOnly} onFilterChange={setShowHighPriorityOnly} />
        )}
      </PageHeader>
      <NewTicketForm
        hasSupportAccess={hasSupportAccess}
        isLoading={isLoading}
        onTicketCreated={addTicket}
      />

      {isLoading && <p>Sjekker tilgang …</p>}
      {loadError && <p role="alert">{loadError}</p>}
      {hasSupportAccess && (
        <TicketList
          tickets={tickets}
          showHighPriorityOnly={showHighPriorityOnly}
          updateTicketList={updateTicketList}
        />
      )}
    </main>
  );
}
