import { useState } from 'react'; // Import the hook used to store the editing state.
import PrioritySelect from './PrioritySelect.jsx'; // Import the priority dropdown.
import './style/Ticket.css'; // Load the styles for a ticket.

export default function Ticket({ ticket, updateTicketList }) { // Receive the ticket and the callback that updates the list.
  const [draft, setDraft] = useState(null); // Use null to mean the editing form is closed.
  const [isSaving, setIsSaving] = useState(false); // Track whether a save request is still in progress.
  const [error, setError] = useState(''); // Keep any error message in state.
  const [message, setMessage] = useState(''); // Keep any success message in state.
  const isClosed = ticket.status === 'Avsluttet'; // Check whether edits are allowed for this ticket.
  const priority = ticket.prioritet ?? 'Normal'; // Display Normal if the existing ticket has no priority value.

  // Use a draft so edits do not change the saved ticket until they are submitted.
  function startEditing() { // Define the action that opens the editing form.
    setDraft({ // Create the editable draft in state.
      title: ticket.tittel, // Copy the current title into the draft.
      description: ticket.beskrivelse, // Copy the current description into the draft.
      status: ticket.status, // Copy the current status into the draft.
      priority, // Copy the current priority into the draft.
    }); // Finish creating the draft.
    setError(''); // Clear an earlier error before editing.
    setMessage(''); // Clear an earlier success message.
  } // End the action that starts editing.

  async function saveTicket(event) { // Define the asynchronous handler that submits the form.
    event.preventDefault(); // Keep the browser from reloading the page on submit.
    setIsSaving(true); // Disable editing and switch the save button into its loading state.
    setError(''); // Remove the previous error message.

    try { // Catch connection errors and invalid JSON.
      const response = await fetch(`/api/saker/${ticket.id}`, { // Send the request for this ticket and wait for the HTTP response.
        method: 'PATCH', // Use PATCH to update an existing ticket.
        headers: { 'Content-Type': 'application/json' }, // Tell the server the request body is JSON.
        body: JSON.stringify({ tittel: draft.title, beskrivelse: draft.description, status: draft.status, prioritet: draft.priority }), // Serialize the draft and send the field names expected by the API.
      }); // Finish the fetch request options.
      const data = await response.json(); // Wait for the response body to be parsed as JSON.
      if (!response.ok) { // Check whether the server returned an unsuccessful status.
        setError(data.melding || 'Kunne ikke lagre endringene. Prøv igjen.'); // Show the server's message or a fallback message.
        return; // Stop before changing the ticket list on a failed save.
      } // End the unsuccessful-response branch.
      // App owns the list, so it receives the saved ticket.
      updateTicketList(data); // Replace the ticket in the shared list with the server response.
      setDraft(null); // Clear the draft to close the form.
      setMessage(data.status === 'Avsluttet' ? 'Saken er avsluttet.' : 'Endringene er lagret.'); // Choose a confirmation based on the ticket's status.
    } catch { // Handle a connection failure or invalid response.
      setError('Kunne ikke lagre endringene. Prøv igjen.'); // Display a fallback message for the failed save.
    } finally { // Run cleanup on success or failure.
      setIsSaving(false); // Stop the saving state.
    } // End the cleanup block.
  } // End the save handler.

  return ( // Return JSX for one ticket.
    <li className="ticket">{/* Wrap the ticket in a list item. */}
      <h3>#{ticket.id} {ticket.tittel}</h3>{/* Display its ticket number and title. */}
      <p>Status: {ticket.status}</p>{/* Display the current workflow status. */}
      <p>{/* Start the priority paragraph. */}
        Prioritet: <strong className={priority === 'Høy' ? 'high-priority' : undefined}>{priority}</strong>{/* Display the priority and apply the high-priority style when needed. */}
      </p>{/* Close the priority paragraph. */}
      <p className="ticket-description">{ticket.beskrivelse}</p>{/* Display the ticket description. */}
      {isClosed && ticket.avsluttet && <p>Avsluttet {ticket.avsluttet} UTC</p>}{/* Show the closing time only when it exists on a closed ticket. */}
      {draft && ( // Render the edit form when a draft exists.
        <form onSubmit={saveTicket} aria-label={`Rediger sak ${ticket.id}`}>{/* Connect form submission to the save handler and label the form. */}
          <label>{/* Wrap the title field in a label. */}
            Tittel{/* Show the title field's label. */}
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={120} required disabled={isSaving} />{/* Bind the title field to the draft and disable it during saving. */}
          </label>{/* Close the title label. */}
          <label>{/* Open the label around the description field. */}
            Beskrivelse{/* Show the description field's label. */}
            <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={4000} rows={4} required disabled={isSaving} />{/* Keep the description field in sync with the draft. */}
          </label>{/* Close the description label. */}
          <label>{/* Open the label around the status dropdown. */}
            Status{/* Show the status field's label. */}
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} disabled={isSaving}>{/* Update the draft's status when support changes the selection. */}
              <option>{ticket.status}</option>{/* Offer the current saved status. */}
              <option>{ticket.status === 'Åpen' ? 'Pågår' : 'Avsluttet'}</option>{/* Offer the next valid status in the workflow. */}
            </select>{/* Close the status dropdown. */}
          </label>{/* Close the status label. */}
          <PrioritySelect // Render the priority dropdown.
            priority={draft.priority} // Pass the draft's current priority to the dropdown.
            onChange={(newPriority) => setDraft({ ...draft, priority: newPriority })} // Update only the priority field in a fresh draft object.
            disabled={isSaving} // Disable the dropdown while a save is in progress.
          />{/* Close the PrioritySelect component tag. */}
          <div className="ticket-actions">{/* Group the form's action buttons. */}
            <button type="submit" disabled={isSaving}>{isSaving ? 'Lagrer …' : 'Lagre endringer'}</button>{/* Submit the form and show progress while the request is pending. */}
            <button type="button" disabled={isSaving} onClick={() => { setDraft(null); setError(''); }}>Avbryt</button>{/* Discard the draft and clear the error when editing is cancelled. */}
          </div>{/* Close the group of action buttons. */}
        </form> // Close the edit form.
      )}{/* End the conditional rendering of the form. */}
      {!isClosed && !draft && <button type="button" onClick={startEditing}>Rediger</button>}{/* Offer the edit button only for an active ticket without an open draft. */}
      {error && <p role="alert">{error}</p>}{/* Announce an error when one is present. */}
      {message && <p role="status">{message}</p>}{/* Announce a confirmation when one is present. */}
    </li> // Close the ticket list item.
  ); // End the JSX return expression.
} // End the Ticket component.
