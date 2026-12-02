import { useState } from 'react';
import './style/NewTicketForm.css';

export default function NewTicketForm({ harSupporttilgang, laster, vedOpprettet }) {
  const [tittel, setTittel] = useState('');
  const [beskrivelse, setBeskrivelse] = useState('');
  const [lagrer, setLagrer] = useState(false);
  const [skjemafeil, setSkjemafeil] = useState('');
  const [melding, setMelding] = useState('');

  async function registrerSak(hendelse) {
    // React sender skjemaet med fetch, så nettleseren slipper å laste siden på nytt.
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
        setSkjemafeil(data.melding || 'Sjekk tittel og beskrivelse.');
        return;
      }
      if (!svar.ok) throw new Error('Lagring feilet');

      const sak = await svar.json();
      vedOpprettet(sak);
      setTittel('');
      setBeskrivelse('');
      setMelding(`Sak #${sak.id} er opprettet.`);
    } catch {
      setSkjemafeil('Kunne ikke lagre saken. Prøv igjen.');
    } finally {
      setLagrer(false);
    }
  }

  const knappetekst = harSupporttilgang ? 'Opprett sak' : 'Send inn sak';

  return (
    <section className="ny-sak panel" aria-labelledby="ny-sak">
      <h2 id="ny-sak">{harSupporttilgang ? 'Registrer ny sak' : 'Meld inn et problem'}</h2>
      <form onSubmit={registrerSak}>
        <label htmlFor="tittel">Tittel</label>
        <input
          id="tittel"
          value={tittel}
          onChange={(hendelse) => setTittel(hendelse.target.value)}
          maxLength={120}
          required
        />

        <label htmlFor="beskrivelse">Beskrivelse</label>
        <textarea
          id="beskrivelse"
          value={beskrivelse}
          onChange={(hendelse) => setBeskrivelse(hendelse.target.value)}
          maxLength={4000}
          rows={4}
          required
        />

        <button type="submit" disabled={laster || lagrer}>
          {lagrer ? 'Lagrer …' : knappetekst}
        </button>
      </form>
      {skjemafeil && <p role="alert">{skjemafeil}</p>}
      {melding && <p role="status">{melding}</p>}
    </section>
  );
}
