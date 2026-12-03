import { useState } from 'react';
import PrioritySelect from './PrioritySelect.jsx';
import './style/Ticket.css';

export default function Ticket({ sak, oppdaterOversikt }) {
  const [utkast, setUtkast] = useState(null);
  const [lagrer, setLagrer] = useState(false);
  const [feil, setFeil] = useState('');
  const [melding, setMelding] = useState('');
  const avsluttet = sak.status === 'Avsluttet';
  const prioritet = sak.prioritet ?? 'Normal';

  // Skriv i en kopi av saken fram til brukeren trykker Lagre.
  function startRedigering() {
    setUtkast({
      tittel: sak.tittel,
      beskrivelse: sak.beskrivelse,
      status: sak.status,
      prioritet,
    });
    setFeil('');
    setMelding('');
  }

  async function lagre(hendelse) {
    hendelse.preventDefault();
    setLagrer(true);
    setFeil('');

    try {
      const svar = await fetch(`/api/saker/${sak.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(utkast),
      });
      const data = await svar.json();
      if (!svar.ok) {
        setFeil(data.melding || 'Kunne ikke lagre endringene. Prøv igjen.');
        return;
      }
      // Send den lagrede saken tilbake til App, som eier listen.
      oppdaterOversikt(data);
      setUtkast(null);
      setMelding(data.status === 'Avsluttet' ? 'Saken er avsluttet.' : 'Endringene er lagret.');
    } catch {
      setFeil('Kunne ikke lagre endringene. Prøv igjen.');
    } finally {
      setLagrer(false);
    }
  }

  return (
    <li className="sak">
      <h3>#{sak.id} {sak.tittel}</h3>
      <p>Status: {sak.status}</p>
      <p>
        Prioritet: <strong className={prioritet === 'Høy' ? 'prioritet-hoy' : undefined}>{prioritet}</strong>
      </p>
      <p className="saksbeskrivelse">{sak.beskrivelse}</p>
      {avsluttet && sak.avsluttet && <p>Avsluttet {sak.avsluttet} UTC</p>}
      {utkast && (
        <form onSubmit={lagre} aria-label={`Rediger sak ${sak.id}`}>
          <label>
            Tittel
            <input value={utkast.tittel} onChange={(e) => setUtkast({ ...utkast, tittel: e.target.value })} maxLength={120} required disabled={lagrer} />
          </label>
          <label>
            Beskrivelse
            <textarea value={utkast.beskrivelse} onChange={(e) => setUtkast({ ...utkast, beskrivelse: e.target.value })} maxLength={4000} rows={4} required disabled={lagrer} />
          </label>
          <label>
            Status
            <select value={utkast.status} onChange={(e) => setUtkast({ ...utkast, status: e.target.value })} disabled={lagrer}>
              <option>{sak.status}</option>
              <option>{sak.status === 'Åpen' ? 'Pågår' : 'Avsluttet'}</option>
            </select>
          </label>
          <PrioritySelect
            prioritet={utkast.prioritet}
            vedEndring={(nyPrioritet) => setUtkast({ ...utkast, prioritet: nyPrioritet })}
            deaktivert={lagrer}
          />
          <div className="sakshandlinger">
            <button type="submit" disabled={lagrer}>{lagrer ? 'Lagrer …' : 'Lagre endringer'}</button>
            <button type="button" disabled={lagrer} onClick={() => { setUtkast(null); setFeil(''); }}>Avbryt</button>
          </div>
        </form>
      )}
      {!avsluttet && !utkast && <button type="button" onClick={startRedigering}>Rediger</button>}
      {feil && <p role="alert">{feil}</p>}
      {melding && <p role="status">{melding}</p>}
    </li>
  );
}
