import { useEffect, useState } from 'react'; // Import the hooks for effects and component state.
import PageHeader from './components/PageHeader.jsx'; // Import the page header.
import PriorityFilter from './components/PriorityFilter.jsx'; // Import the support filter menu.
import NewTicketForm from './components/NewTicketForm.jsx'; // Import the form for reporting a new ticket.
import TicketList from './components/TicketList.jsx'; // Import the component that renders the ticket list.
import './App.css'; // Load the application layout styles.

export default function App() { // Define the main React component.
  const [tickets, setTickets] = useState([]); // Store the fetched tickets in state.
  const [hasSupportAccess, setHasSupportAccess] = useState(false); // Start without support access until the API confirms it.
  const [isLoading, setIsLoading] = useState(true); // Show a loading state while checking access and fetching tickets.
  const [loadError, setLoadError] = useState(''); // Store a message if loading the tickets fails.

  // Keep the filter choice in App so the menu and list can share it.
  const [showHighPriorityOnly, setShowHighPriorityOnly] = useState(false); // Default to showing all tickets.

  // Load the ticket list on entry and handle the regular user's 403.
  useEffect(() => { // Start the effect that fetches the ticket list.
    const controller = new AbortController(); // Create a controller that can cancel the HTTP request.

    async function loadTickets() { // Define an asynchronous function for loading the tickets.
      try { // Handle errors from the request and its response.
        const response = await fetch('/api/saker', { signal: controller.signal }); // Request the ticket list and wait for the HTTP response.
        if (response.status === 403) return; // Treat HTTP 403 as the normal result for a regular user.
        if (!response.ok) throw new Error('Henting feilet'); // Send other unsuccessful responses to the error handler.

        const data = await response.json(); // Read the JSON response as JavaScript data.
        if (!controller.signal.aborted) { // Update state only if the request is still active.
          setHasSupportAccess(true); // Enable the support view on a successful response.
          setTickets(data); // Save the returned tickets in state.
        } // End the check for an active request.
      } catch { // Handle a fetch or JSON parsing error.
        if (!controller.signal.aborted) { // Ignore errors caused by cancellation.
          setLoadError('Kunne ikke hente saker. Last inn siden på nytt for å prøve igjen.'); // Save a message the interface can show to the user.
        } // End the cancellation check.
      } finally { // Finish the loading state on success or error.
        if (!controller.signal.aborted) setIsLoading(false); // Stop showing the loading message if the request is still active.
      } // End the final cleanup block.
    } // End the asynchronous loading function.

    loadTickets(); // Start fetching the ticket list.
    return () => controller.abort(); // Cancel the request when React cleans up this effect.
  }, []); // Use an empty dependency list so ordinary state changes do not repeat the fetch.

  function addTicket(ticket) { // Receive a newly created ticket from the form.
    if (hasSupportAccess) setTickets((previousTickets) => [ticket, ...previousTickets]); // Add the ticket to the top of the list in the support view.
  } // End the new-ticket callback.

  // Update only the saved ticket with a matching ID.
  function updateTicketList(updatedTicket) { // Receive the updated ticket returned by the API.
    setTickets((previousTickets) => previousTickets.map((ticket) => { // Create a fresh list from the previous list.
      return ticket.id === updatedTicket.id ? updatedTicket : ticket; // Replace the matching ticket and retain every other one.
    })); // Finish the list update.
  } // End the update callback.

  return ( // Return the application's JSX.
    <main className="app">{/* Wrap the main content in the application's layout. */}
      <PageHeader>{/* Open the header so the filter can be passed in as children. */}
        {hasSupportAccess && ( // Render the filter only in the support view.
          <PriorityFilter showHighPriorityOnly={showHighPriorityOnly} onFilterChange={setShowHighPriorityOnly} /> // Pass the current choice and the setter into the filter.
        )}{/* End the conditional rendering of the filter. */}
      </PageHeader>{/* Close the header. */}
      <NewTicketForm // Render the new-ticket form.
        hasSupportAccess={hasSupportAccess} // Pass the access flag so the form can choose the right labels.
        isLoading={isLoading} // Pass the loading flag to the form.
        onTicketCreated={addTicket} // Pass the callback that runs after a ticket is created.
      />{/* Close the form component tag. */}

      {isLoading && <p>Sjekker tilgang …</p>}{/* Show a message while access is being checked. */}
      {loadError && <p role="alert">{loadError}</p>}{/* Announce a loading error when one exists. */}
      {hasSupportAccess && ( // Render the ticket list only for support.
        <TicketList // Open the list component.
          tickets={tickets} // Pass the complete list of tickets to the component.
          showHighPriorityOnly={showHighPriorityOnly} // Pass the same filter choice used by the menu.
          updateTicketList={updateTicketList} // Pass the callback used after a ticket is updated.
        /> // Close the list component tag.
      )}{/* End the conditional rendering of the ticket list. */}
    </main> // Close the main content.
  ); // End the JSX return expression.
} // End the App component.
