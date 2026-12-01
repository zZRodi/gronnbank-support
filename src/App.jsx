import { useEffect, useState } from 'react';
import Sak from './Sak.jsx';

export default function App() {
  const [saker, setSaker] = useState([]);
  const [harSupporttilgang, setHarSupporttilgang] = useState(false);
  const [tittel, setTittel] = useState('');
  const [beskrivelse, setBeskrivelse] = useState('');
  const [laster, setLaster] = useState(true);
  const [lagrer, setLagrer] = useState(false);
  const [hentefeil, setHentefeil] = useState('');
  const [skjemafeil, setSkjemafeil] = useState('');
  const [melding, setMelding] = useState('');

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
        if (!kontroll.signal.aborted) setHentefeil('Kunne ikke hente saker. Last inn siden på nytt for å prøve igjen.');
      } finally {
        if (!kontroll.signal.aborted) setLaster(false);
      }
    }

    hentSaker();
    return () => kontroll.abort();
  }, []);

  async function registrerSak(hendelse) {
    hendelse.preventDefault();
    setLagrer(true);
    setSkjemafeil('');
    setMelding('');

    try {
      const svar = await fetch('/api/saker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tittel, beskrivelse }),
      });
      if (svar.status === 400) {
        const data = await svar.json();
        setSkjemafeil(data.melding);
        return;
      }
      if (!svar.ok) throw new Error('Lagring feilet');

      const sak = await svar.json();
      if (harSupporttilgang) setSaker((tidligere) => [sak, ...tidligere]);
      setTittel('');
      setBeskrivelse('');
      setMelding(`Sak #${sak.id} er opprettet.`);
    } catch {
      setSkjemafeil('Kunne ikke lagre saken. Prøv igjen.');
    } finally {
      setLagrer(false);
    }
  }

  function oppdaterOversikt(endretSak) {
    setSaker((tidligere) => tidligere.map((sak) => sak.id === endretSak.id ? endretSak : sak));
  }

  return (
    <main>
      <header>
        <h1>GrønnBank brukerstøtte</h1>
      </header>

      <section aria-labelledby="ny-sak">
        <h2 id="ny-sak">{harSupporttilgang ? 'Registrer ny sak' : 'Meld inn et problem'}</h2>
        <form onSubmit={registrerSak}>
          <label htmlFor="tittel">Tittel</label>
          <input id="tittel" value={tittel} onChange={(e) => setTittel(e.target.value)} maxLength={120} required />

          <label htmlFor="beskrivelse">Beskrivelse</label>
          <textarea id="beskrivelse" value={beskrivelse} onChange={(e) => setBeskrivelse(e.target.value)} maxLength={4000} rows={4} required />

          <button type="submit" disabled={laster || lagrer}>
            {lagrer ? 'Lagrer …' : harSupporttilgang ? 'Opprett sak' : 'Send inn sak'}
          </button>
        </form>
        {skjemafeil && <p role="alert">{skjemafeil}</p>}
        {melding && <p role="status">{melding}</p>}
      </section>

      {laster && <p>Sjekker tilgang …</p>}
      {hentefeil && <p role="alert">{hentefeil}</p>}
      {harSupporttilgang && (
        <section aria-labelledby="saksoversikt">
          <h2 id="saksoversikt">Saksoversikt</h2>
          {!laster && !hentefeil && saker.length === 0 && <p>Ingen saker registrert ennå.</p>}
          {saker.length > 0 && (
            <ul className="saksliste">
              {saker.map((sak) => (
                <Sak key={sak.id} sak={sak} oppdaterOversikt={oppdaterOversikt} />
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
