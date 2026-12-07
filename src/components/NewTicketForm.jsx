import { useState } from 'react';
import './style/NewTicketForm.css';

// Skjemaet holder på teksten brukeren skriver og gir App beskjed når en sak er opprettet.
export default function NewTicketForm({ hasSupportAccess, isLoading, onTicketCreated }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');

  // Sender tittel og beskrivelse som JSON til API-et og viser saksnummer eller feilmelding.
  async function submitTicket(event) {
    event.preventDefault();
    setIsSaving(true);
    setFormError('');
    setMessage('');

    try {
      const response = await fetch('/api/saker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tittel: title, beskrivelse: description }),
      });

      if (response.status === 400) {
        const data = await response.json();
        setFormError(data.melding || 'Sjekk tittel og beskrivelse.');
        return;
      }
      if (!response.ok) throw new Error('Lagring feilet');

      const ticket = await response.json();
      onTicketCreated(ticket);
      setTitle('');
      setDescription('');
      setMessage(`Sak #${ticket.id} er opprettet.`);
    } catch {
      setFormError('Kunne ikke lagre saken. Prøv igjen.');
    } finally {
      setIsSaving(false);
    }
  }

  const submitLabel = hasSupportAccess ? 'Opprett sak' : 'Send inn sak';

  return (
    <section className="new-ticket panel" aria-labelledby="new-ticket">
      <h2 id="new-ticket">{hasSupportAccess ? 'Registrer ny sak' : 'Meld inn et problem'}</h2>
      <form onSubmit={submitTicket}>
        <label htmlFor="title">Tittel</label>
        <input
          id="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          required
        />

        <label htmlFor="description">Beskrivelse</label>
        <textarea
          id="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={4000}
          rows={4}
          required
        />

        <button type="submit" disabled={isLoading || isSaving}>
          {isSaving ? 'Lagrer …' : submitLabel}
        </button>
      </form>
      {formError && <p role="alert">{formError}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
