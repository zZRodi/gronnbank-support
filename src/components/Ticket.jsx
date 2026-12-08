import { useState } from 'react';
import PrioritySelect from './PrioritySelect.jsx';
import './style/Ticket.css';

export default function Ticket({ ticket, updateTicketList }) {
  const [draft, setDraft] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isClosed = ticket.status === 'Avsluttet';
  const priority = ticket.prioritet ?? 'Normal';

  // Kopierer saken til et utkast slik at brukeren kan avbryte før endringene lagres.
  function startEditing() {
    setDraft({
      title: ticket.tittel,
      description: ticket.beskrivelse,
      status: ticket.status,
      priority,
    });
    setError('');
    setMessage('');
  }

  // Lagrer utkastet med PATCH og gir App den oppdaterte saken fra API-et.
  async function saveTicket(event) {
    event.preventDefault();
    setIsSaving(true);
    setError('');

    try {
      const response = await fetch(`/api/saker/${ticket.id}`, {
        method: 'PATCH', //vi vill oppdatere
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tittel: draft.title, beskrivelse: draft.description, status: draft.status, prioritet: draft.priority }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.melding || 'Kunne ikke lagre endringene. Prøv igjen.');
        return;
      }
      updateTicketList(data);
      setDraft(null);
      setMessage(data.status === 'Avsluttet' ? 'Saken er avsluttet.' : 'Endringene er lagret.');
    } catch {
      setError('Kunne ikke lagre endringene. Prøv igjen.');
    } finally {
      setIsSaving(false);
    }
  }

  // Viser saksdetaljene og åpner redigeringsskjemaet når det finnes et utkast.
  return (
    <li className="ticket">
      <h3>#{ticket.id} {ticket.tittel}</h3>
      <p>Status: {ticket.status}</p>
      <p>
        Prioritet: <strong className={priority === 'Høy' ? 'high-priority' : undefined}>{priority}</strong>
      </p>
      <p className="ticket-description">{ticket.beskrivelse}</p>
      {isClosed && ticket.avsluttet && <p>Avsluttet {ticket.avsluttet} UTC</p>}
      {draft && (
        <form onSubmit={saveTicket} aria-label={`Rediger sak ${ticket.id}`}>
          <label>
            Tittel
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={120} required disabled={isSaving} />
          </label>
          <label>
            Beskrivelse
            <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={4000} rows={4} required disabled={isSaving} />
          </label>
          <label>
            Status
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} disabled={isSaving}>
              <option>{ticket.status}</option>
              <option>{ticket.status === 'Åpen' ? 'Pågår' : 'Avsluttet'}</option>
            </select>
          </label>
          <PrioritySelect
            priority={draft.priority}
            onChange={(newPriority) => setDraft({ ...draft, priority: newPriority })}
            disabled={isSaving}
          />
          <div className="ticket-actions">
            <button type="submit" disabled={isSaving}>{isSaving ? 'Lagrer …' : 'Lagre endringer'}</button>
            <button type="button" disabled={isSaving} onClick={() => { setDraft(null); setError(''); }}>Avbryt</button>
          </div>
        </form>
      )}
      {!isClosed && !draft && <button type="button" onClick={startEditing}>Rediger</button>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </li>
  );
}
