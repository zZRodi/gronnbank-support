import { useEffect, useState } from 'react';
import PageHeader from './components/PageHeader.jsx';
import PriorityFilter from './components/PriorityFilter.jsx';
import NewTicketForm from './components/NewTicketForm.jsx';
import TicketList from './components/TicketList.jsx';
import './App.css';

export default function App() {
  const [saker, setSaker] = useState([]);
  const [harSupporttilgang, setHarSupporttilgang] = useState(false);
  const [laster, setLaster] = useState(true);
  const [hentefeil, setHentefeil] = useState('');

  // Toppmenyen og saksoversikten bruker samme filtervalg.
  const [visBareHoy, setVisBareHoy] = useState(false);

  // Spør API-et om sakslisten når siden åpnes. Vanlige brukere får 403.
  useEffect(() => {
    const kontroll = new AbortController();

    async function hentSaker() {
      try {
        const svar = await fetch('/api/saker', { signal: kontroll.signal });
        if (svar.status === 403) return;
        if (!svar.ok) throw new Error('Henting feilet');

        const data = await svar.json();
        if (!kontroll.signal.aborted) {
          setHarSupporttilgang(true);
          setSaker(data);
        }
      } catch {
        if (!kontroll.signal.aborted) {
          setHentefeil('Kunne ikke hente saker. Last inn siden på nytt for å prøve igjen.');
        }
      } finally {
        if (!kontroll.signal.aborted) setLaster(false);
      }
    }

    hentSaker();
    return () => kontroll.abort();
  }, []);

  function leggTilSak(sak) {
    if (harSupporttilgang) setSaker((tidligere) => [sak, ...tidligere]);
  }

  // Bytt bare ut saken med riktig ID når redigeringen er lagret.
  function oppdaterOversikt(endretSak) {
    setSaker((tidligere) => tidligere.map((sak) => {
      return sak.id === endretSak.id ? endretSak : sak;
    }));
  }

  return (
    <main className="app">
      <PageHeader>
        {harSupporttilgang && (
          <PriorityFilter visBareHoy={visBareHoy} endreFilter={setVisBareHoy} />
        )}
      </PageHeader>
      <NewTicketForm
        harSupporttilgang={harSupporttilgang}
        laster={laster}
        vedOpprettet={leggTilSak}
      />

      {laster && <p>Sjekker tilgang …</p>}
      {hentefeil && <p role="alert">{hentefeil}</p>}
      {harSupporttilgang && (
        <TicketList
          saker={saker}
          visBareHoy={visBareHoy}
          oppdaterOversikt={oppdaterOversikt}
        />
      )}
    </main>
  );
}
