import { useState } from 'react'; // Import the hook that stores the form values.
import './style/NewTicketForm.css'; // Load the stylesheet for the new-ticket form.

export default function NewTicketForm({ hasSupportAccess, isLoading, onTicketCreated }) { // Define the form and receive access, loading, and success props.
  const [title, setTitle] = useState(''); // Store the current title.
  const [description, setDescription] = useState(''); // Store the current description.
  const [isSaving, setIsSaving] = useState(false); // Track whether the form is being sent.
  const [formError, setFormError] = useState(''); // Store any validation or submission error.
  const [message, setMessage] = useState(''); // Store the confirmation message.

  async function submitTicket(event) { // Define the asynchronous handler for form submission.
    // Send the form with fetch to keep the user on the same page.
    event.preventDefault(); // Prevent the browser from reloading the page.
    setIsSaving(true); // Mark the form as saving.
    setFormError(''); // Clear an old error.
    setMessage(''); // Clear an old confirmation.

    try { // Start the code that sends and handles the request.
      const response = await fetch('/api/saker', { // Send the create request and wait for the HTTP response.
        method: 'POST', // Use POST to create a new ticket.
        headers: { 'Content-Type': 'application/json' }, // Tell the server the request body is JSON.
        body: JSON.stringify({ tittel: title, beskrivelse: description }), // Serialize the title and description using the API's field names.
      }); // Finish the request options.

      if (response.status === 400) { // Handle bad input separately from other failures.
        const data = await response.json(); // Read the server's validation response as JSON.
        setFormError(data.melding || 'Sjekk tittel og beskrivelse.'); // Display the validation message or a fallback.
        return; // Stop handling the submission when validation fails.
      } // End the validation response branch.
      if (!response.ok) throw new Error('Lagring feilet'); // Send other HTTP failures to catch.

      const ticket = await response.json(); // Parse the successful response.
      onTicketCreated(ticket); // Notify App that a ticket was created.
      setTitle(''); // Reset the title field.
      setDescription(''); // Reset the description field.
      setMessage(`Sak #${ticket.id} er opprettet.`); // Confirm the ticket number to the user.
    } catch { // Catch network or response errors.
      setFormError('Kunne ikke lagre saken. Prøv igjen.'); // Display a message if the ticket could not be saved.
    } finally { // Finish the saving state regardless of the outcome.
      setIsSaving(false); // Re-enable the submit button.
    } // End the cleanup block.
  } // End the submission handler.

  const submitLabel = hasSupportAccess ? 'Opprett sak' : 'Send inn sak'; // Use a button label that matches the current view.

  return ( // Return the form's JSX.
    <section className="new-ticket panel" aria-labelledby="new-ticket">{/* Start the named section for creating a ticket. */}
      <h2 id="new-ticket">{hasSupportAccess ? 'Registrer ny sak' : 'Meld inn et problem'}</h2>{/* Display a heading that matches the user's access. */}
      <form onSubmit={submitTicket}>{/* Connect the form to the submit handler. */}
        <label htmlFor="title">Tittel</label>{/* Associate the title label with its input. */}
        <input // Open the title input.
          id="title" // Give the input its label target.
          value={title} // Show the title stored in state.
          onChange={(event) => setTitle(event.target.value)} // Save text changes in state as the user types.
          maxLength={120} // Limit the title to 120 characters.
          required // Require a title before native form submission.
        />{/* Finish the title input. */}

        <label htmlFor="description">Beskrivelse</label>{/* Associate the description label with its field. */}
        <textarea // Open the description field.
          id="description" // Give the field its label target.
          value={description} // Show the description stored in state.
          onChange={(event) => setDescription(event.target.value)} // Save description changes in state.
          maxLength={4000} // Limit the description to 4000 characters.
          rows={4} // Give the field four visible rows.
          required // Require a description before native form submission.
        />{/* Finish the description field. */}

        <button type="submit" disabled={isLoading || isSaving}>{/* Disable submission while access is checked or the request is pending. */}
          {isSaving ? 'Lagrer …' : submitLabel}{/* Display progress or the usual submit button label. */}
        </button>{/* Close the submit button. */}
      </form>{/* Close the form. */}
      {formError && <p role="alert">{formError}</p>}{/* Announce a form error when one exists. */}
      {message && <p role="status">{message}</p>}{/* Announce the confirmation after a successful submission. */}
    </section> // Close the new-ticket section.
  ); // End the JSX return expression.
} // End the form component.
