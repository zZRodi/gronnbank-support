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
        method: 'POST', // forteller serveren hva nettleseren ber den om å gjøre.
        headers: { 'Content-Type': 'application/json' }, //Headeren forteller hvilket format du sender
        body: JSON.stringify({ tittel: title, beskrivelse: description }), //er innholdet du sender
      });

      if (response.status === 400) { // API-et avviste det som ble sendt inn
        const data = await response.json();
        setFormError(data.melding || 'Sjekk tittel og beskrivelse.');
        return;
      }
      if (!response.ok) throw new Error('Lagring feilet');

      const ticket = await response.json(); //leser JSON svaret.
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
        <label htmlFor="title">Tittel</label> {/*kobler teksten «Tittel» til feltet med id="title". Når brukeren klikker på etiketten, flyttes fokus til feltet. */}
        <input
          id="title"
          value={title} //viser verdien React har lagret i title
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
          rows={4} //starthøyde på omtrent fire tekstlinjer
          required
        />

        <button type="submit" disabled={isLoading || isSaving}> {/*gjør knappen utilgjengelig mens appen sjekker tilgang (isLoading) eller mens en sak sendes inn*/}
          {isSaving ? 'Lagrer …' : submitLabel}
        </button>
      </form>
      {formError && <p role="alert">{formError}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
