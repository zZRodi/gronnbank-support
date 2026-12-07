const express = require('express'); // Load Express to serve the HTTP API.
const { mkdirSync } = require('node:fs'); // Import the helper for creating directories.
const { BlockList, isIPv4 } = require('node:net'); // Import IPv4 validation and subnet matching.
const { dirname, join } = require('node:path'); // Import helpers for building file paths and finding parent directories.
const { DatabaseSync } = require('node:sqlite'); // Import the built-in SQLite database class.

const databaseFile = process.env.DATABASE_PATH || join(__dirname, 'data', 'saker.sqlite'); // Use the configured database path, falling back to a local SQLite file.
mkdirSync(dirname(databaseFile), { recursive: true }); // Create the parent directory if it does not exist.
const db = new DatabaseSync(databaseFile); // Open the database file, creating it when needed.

// Keep tickets on disk so they survive a restart.
db.exec(/* Run the SQL that initializes the database. */ `
  CREATE TABLE IF NOT EXISTS saker ( /* Create the tickets table only if it is missing. */
    id INTEGER PRIMARY KEY, /* Give each ticket a unique integer primary key. */
    tittel TEXT NOT NULL, /* Require a title for every ticket. */
    beskrivelse TEXT NOT NULL, /* Require a description for every ticket. */
    status TEXT NOT NULL DEFAULT 'Åpen' CHECK (status IN ('Åpen', 'Pågår', 'Avsluttet')), /* Start tickets as open and restrict the allowed status values. */
    opprettet TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, /* Record the creation time by default. */
    endret TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, /* Initialize the last-modified time. */
    avsluttet TEXT /* Leave the closing time empty until the ticket is closed. */
  ) /* End the table's column list. */
`); // Finish and execute the CREATE TABLE statement.

// Check and add the priority column in one transaction.
db.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;'); // Wait up to five seconds for a database lock and acquire the write lock up front.
try { // Start the migration with error handling.
  const columns = db.prepare('PRAGMA table_info(saker)').all(); // Read the existing columns in the table.
  const hasPriorityColumn = columns.some((column) => column.name === 'prioritet'); // Check whether the priority column is already present.

  if (!hasPriorityColumn) { // Change the table only if the priority column is missing.
    // Existing tickets receive the default priority too.
    db.exec(/* Execute the SQL that adds the new column. */ `
      ALTER TABLE saker /* Change the existing tickets table. */
      ADD COLUMN prioritet TEXT NOT NULL DEFAULT 'Normal' /* Add a required priority column with Normal as its default. */
      CHECK (prioritet IN ('Lav', 'Normal', 'Høy')) /* Restrict priority to the three values supported by the application. */
    `); // Finish executing the ALTER TABLE statement.
  } // End the check for a missing priority column.

  db.exec('COMMIT'); // Commit the schema change.
} catch (error) { // Handle a database migration failure.
  db.exec('ROLLBACK'); // Roll back the transaction if the migration fails.
  throw error; // Surface the original error and stop startup.
} // End the migration error handler.

const listTickets = db.prepare('SELECT * FROM saker ORDER BY id DESC'); // Prepare a query that lists tickets from newest ID to oldest.
const getTicket = db.prepare('SELECT * FROM saker WHERE id = ?'); // Prepare a query that takes one ticket ID as a parameter.
const insertTicket = db.prepare('INSERT INTO saker (tittel, beskrivelse) VALUES (?, ?)'); // Prepare an insert with placeholders for the title and description.

const updateTicket = db.prepare(/* Prepare the query that updates an existing ticket. */ `
  UPDATE saker /* Select the table to update. */
  SET tittel = ?, beskrivelse = ?, status = ?, prioritet = COALESCE(?, prioritet), /* Set the editable fields and keep the current priority if the argument is NULL. */
      endret = CURRENT_TIMESTAMP, /* Record when this update happened. */
      avsluttet = CASE WHEN ? = 'Avsluttet' THEN CURRENT_TIMESTAMP ELSE NULL END /* Record a closing time only when the new status is closed. */
  WHERE id = ? AND status = ? /* Match the ID and the status read before the update. */
  RETURNING * /* Return the updated row from SQLite. */
`); // Finish preparing the update query.

function validateTicketText(body) { // Define shared validation for ticket text.
  const title = typeof body?.tittel === 'string' ? body.tittel.trim() : ''; // Accept a string title and trim its surrounding whitespace.
  const description = typeof body?.beskrivelse === 'string' ? body.beskrivelse.trim() : ''; // Accept a string description and trim its surrounding whitespace.

  if (!title || !description) { // Check for a missing title or description after trimming.
    return { melding: 'Skriv inn både tittel og beskrivelse.' }; // Return the API message for missing fields.
  } // End the required-field check.
  if (title.length > 120 || description.length > 4000) { // Enforce the two text length limits.
    return { melding: 'Tittel kan ha maks 120 tegn og beskrivelse maks 4000 tegn.' }; // Return the API message for text that exceeds the limit.
  } // End the length check.
  return { title, description }; // Return the validated values to the route handler.
} // End the validation helper.

// Nginx sets X-Client-IP to the address it sees for the client.
const supportSubnet = process.env.SUPPORT_CLIENT_SUBNET; // Read the allowed support subnet from the service environment.
const supportIp = process.env.SUPPORT_CLIENT_IP; // Read the single-address setting used by older configurations.
const supportAddresses = new BlockList(); // Create the address matcher used by the support check.

if (supportSubnet) { // Prefer the subnet setting when it is present.
  const [network, prefix, ...extraParts] = supportSubnet.split('/'); // Split the CIDR string into the network address and prefix.
  if (!isIPv4(network) || !/^(?:[0-9]|[12][0-9]|3[0-2])$/.test(prefix) || extraParts.length > 0) { // Reject invalid IPv4 addresses, invalid prefixes, or extra segments.
    throw new Error('SUPPORT_CLIENT_SUBNET må være et IPv4-subnett, for eksempel 192.168.10.0/28.'); // Stop startup with a clear message if the subnet setting is invalid.
  } // End subnet validation.
  supportAddresses.addSubnet(network, Number(prefix)); // Add the configured network to the matcher.
} else if (isIPv4(supportIp)) { // Fall back to one allowed address when the subnet is unset.
  supportAddresses.addAddress(supportIp); // Add that single address to the matcher.
} // End support address setup.

function hasSupportAccess(req) { // Define the check for support access.
  const clientIp = req.get('X-Client-IP'); // Read the client address from the header set by Nginx.
  return isIPv4(clientIp) && supportAddresses.check(clientIp); // Require a valid IPv4 address that matches the configured network or address.
} // End the access check.

function requireSupport(req, res, next) { // Define middleware for routes reserved for support.
  res.set('Cache-Control', 'no-store'); // Prevent browsers and proxies from caching protected responses.
  if (!hasSupportAccess(req)) { // Check whether this request has support access.
    return res.status(403).json({ melding: 'Denne handlingen krever supporttilgang.' }); // Return HTTP 403 when the request is not allowed.
  } // End the denial branch.
  return next(); // Pass authorized requests to the next route handler.
} // End the middleware.


const app = express(); // Create the Express application.
app.use(express.json()); // Parse JSON request bodies into req.body.

app.get('/api/helse', (_req, res) => { // Expose a simple health endpoint for testing the API connection.
  res.json({ status: 'ok' }); // Respond with JSON when Express can handle the request.
}); // End the health route.

app.get('/api/saker', requireSupport, (_req, res) => { // Register the ticket-list route behind the support check.
  res.json(listTickets.all()); // Return all tickets from SQLite as JSON.
}); // End the list route.

app.post('/api/saker', (req, res) => { // Register the route for creating a new ticket.
  const data = validateTicketText(req.body); // Validate the title and description in the request body.
  if (data.melding) return res.status(400).json(data); // Return HTTP 400 if validation produced an error.

  // Bind user text as values so it is treated as data.
  const { lastInsertRowid } = insertTicket.run(data.title, data.description); // Insert the ticket and read the row ID assigned by SQLite.
  const ticket = getTicket.get(lastInsertRowid); // Read the newly created ticket.
  return res.status(201).json(hasSupportAccess(req) ? ticket : { id: ticket.id }); // Return HTTP 201 with the full ticket for support or just the ID for a regular user.
}); // End the create route.

app.patch('/api/saker/:id', requireSupport, (req, res) => { // Register the ticket-update route behind the support check.
  const id = Number(req.params.id); // Convert the ID from the route parameter to a number.
  if (!/^[1-9][0-9]*$/.test(req.params.id) || !Number.isSafeInteger(id)) { // Require a positive decimal ID within JavaScript's safe integer range.
    return res.status(400).json({ melding: 'Ugyldig saksnummer.' }); // Return HTTP 400 if the ID is invalid.
  } // End ID validation.

  const ticket = getTicket.get(id); // Read the existing ticket from SQLite.
  if (!ticket) return res.status(404).json({ melding: 'Fant ikke saken.' }); // Return HTTP 404 if the ticket does not exist.
  if (ticket.status === 'Avsluttet') { // Check whether the ticket is already closed.
    return res.status(409).json({ melding: 'Saken er allerede avsluttet.' }); // Return HTTP 409 when an edit conflicts with the closed status.
  } // End the closed-ticket check.

  const fields = req.body; // Read the fields supplied by the client.
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) { // Reject missing bodies, arrays, and values that are not objects.
    return res.status(400).json({ melding: 'Send feltene som skal endres.' }); // Return HTTP 400 if the request body has the wrong format.
  } // End the request-body check.

  const data = validateTicketText({ ...ticket, ...fields }); // Overlay the supplied fields and validate the resulting text.
  if (data.melding) return res.status(400).json(data); // Return HTTP 400 if the updated title or description is invalid.

  // Keep the stored priority when the request leaves it out.
  const hasPriorityUpdate = Object.hasOwn(fields, 'prioritet'); // Check whether the request explicitly included priority.
  const priority = hasPriorityUpdate ? fields.prioritet : null; // Read the requested priority or use null to keep the stored value.
  if (hasPriorityUpdate && !['Lav', 'Normal', 'Høy'].includes(priority)) { // Validate an explicitly supplied priority against the allowed values.
    return res.status(400).json({ melding: 'Velg Lav, Normal eller Høy prioritet.' }); // Return HTTP 400 when the priority is invalid.
  } // End priority validation.

  const status = Object.hasOwn(fields, 'status') ? fields.status : ticket.status; // Use the requested status when supplied, otherwise retain the existing status.
  // An open ticket must enter progress before it can be closed.
  const nextStatus = ticket.status === 'Åpen' ? 'Pågår' : 'Avsluttet'; // Determine the one allowed next status.
  if (status !== ticket.status && status !== nextStatus) { // Allow the current status or the next status in the workflow.
    return res.status(400).json({ melding: 'Denne statusovergangen er ikke tillatt.' }); // Return HTTP 400 for an invalid status transition.
  } // End status validation.

  const updatedTicket = updateTicket.get(data.title, data.description, status, priority, status, id, ticket.status); // Apply the changes and read the row returned by SQLite.
  if (!updatedTicket) return res.status(409).json({ melding: 'Saken er endret. Last inn siden på nytt.' }); // Return HTTP 409 if the row no longer matches the status we read.
  return res.json(updatedTicket); // Send back the updated ticket as JSON.
}); // End the update route.

app.listen(3000, '127.0.0.1', () => { // Listen on localhost so Nginx can reach the API without exposing port 3000 directly.
  console.log('API listening on http://127.0.0.1:3000'); // Log the address used by the running API.
}); // End the server startup call.
