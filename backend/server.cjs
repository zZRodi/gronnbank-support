const express = require('express');
const { mkdirSync } = require('node:fs');
const { BlockList, isIPv4 } = require('node:net');
const { dirname, join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// Åpner SQLite-filen fra tjenestens innstillinger og oppretter tabellen hvis den mangler.
const databaseFile = process.env.DATABASE_PATH || join(__dirname, 'data', 'saker.sqlite');
mkdirSync(dirname(databaseFile), { recursive: true });
const db = new DatabaseSync(databaseFile);

db.exec(`
  CREATE TABLE IF NOT EXISTS saker (
    id INTEGER PRIMARY KEY,
    tittel TEXT NOT NULL,
    beskrivelse TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Åpen' CHECK (status IN ('Åpen', 'Pågår', 'Avsluttet')),
    opprettet TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    endret TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    avsluttet TEXT
  )
`);

// Utvider eksisterende databaser med prioritet. Gamle saker får Normal, og transaksjonen kan rulles tilbake ved feil.
db.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;'); //venter i 5 sekunder og får skrive tilgang
try {
  const columns = db.prepare('PRAGMA table_info(saker)').all(); //henter informasjon
  const hasPriorityColumn = columns.some((column) => column.name === 'prioritet');  //sjekker om det er en kolonne som heter prioritet

  if (!hasPriorityColumn) {
    db.exec(`
      ALTER TABLE saker
      ADD COLUMN prioritet TEXT NOT NULL DEFAULT 'Normal'
      CHECK (prioritet IN ('Lav', 'Normal', 'Høy'))
    `);
  }

  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}

// Forbereder SQL-spørringene. Verdiene fra brukeren settes inn som parametere når spørringene kjøres.
const listTickets = db.prepare('SELECT * FROM saker ORDER BY id DESC');
const getTicket = db.prepare('SELECT * FROM saker WHERE id = ?');
const insertTicket = db.prepare('INSERT INTO saker (tittel, beskrivelse) VALUES (?, ?)');

// oppdaterer en sak i sqlite og gir express den oppdaterte saken tilbake
const updateTicket = db.prepare(`
  --Velger en sak.
  UPDATE saker
  --Angir feltet som skal endres.
  --COALESCE beholder den nye prioriteten, eller beholder den gamle hvis ingen ny prioritet ble sendt.
  SET tittel = ?, beskrivelse = ?, status = ?, prioritet = COALESCE(?, prioritet),
  --lagrer tidspunktet for oppdateringen
      endret = CURRENT_TIMESTAMP,
      --ellers settes avsluttet til NULL, som betyr at feltet er uten verdi
      avsluttet = CASE WHEN ? = 'Avsluttet' THEN CURRENT_TIMESTAMP ELSE NULL END
      --finner sak med riktig ID
  WHERE id = ? AND status = ?
  --Gir tilbake alle fletene i den oppdaterte saken.
  RETURNING *
`);

// Sjekker at tittel og beskrivelse er fylt ut og innenfor lengdegrensene.
function validateTicketText(body) {
  const title = typeof body?.tittel === 'string' ? body.tittel.trim() : '';
  const description = typeof body?.beskrivelse === 'string' ? body.beskrivelse.trim() : '';

  if (!title || !description) {
    return { melding: 'Skriv inn både tittel og beskrivelse.' };
  }
  if (title.length > 120 || description.length > 4000) {
    return { melding: 'Tittel kan ha maks 120 tegn og beskrivelse maks 4000 tegn.' };
  }
  return { title, description };
}

// Leser hvilke IP-adresser som får supporttilgang. Nginx sender klientens adresse i X-Client-IP.
const supportSubnet = process.env.SUPPORT_CLIENT_SUBNET;
const supportIp = process.env.SUPPORT_CLIENT_IP;
const supportAddresses = new BlockList();

if (supportSubnet) {
  const [network, prefix, ...extraParts] = supportSubnet.split('/');
  if (!isIPv4(network) || !/^(?:[0-9]|[12][0-9]|3[0-2])$/.test(prefix) || extraParts.length > 0) {
    throw new Error('SUPPORT_CLIENT_SUBNET må være et IPv4-subnett, for eksempel 192.168.10.0/28.');
  }
  supportAddresses.addSubnet(network, Number(prefix));
} else if (isIPv4(supportIp)) {
  supportAddresses.addAddress(supportIp);
}

function hasSupportAccess(req) {
  const clientIp = req.get('X-Client-IP');
  return isIPv4(clientIp) && supportAddresses.check(clientIp);
}

// Sperrer beskyttede API-ruter for klienter uten supporttilgang.
function requireSupport(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (!hasSupportAccess(req)) {
    return res.status(403).json({ melding: 'Denne handlingen krever supporttilgang.' });
  }
  return next();
}


// Starter Express-oppsettet og gjør JSON fra forespørsler tilgjengelig i req.body.
const app = express();
app.use(express.json());

// Helseruten brukes til å sjekke om API-et svarer. Support kan i tillegg hente saksoversikten.
app.get('/api/helse', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/saker', requireSupport, (_req, res) => {
  res.json(listTickets.all());
});

// Oppretter en sak. Vanlige brukere får saksnummeret, mens support får hele saken.
app.post('/api/saker', (req, res) => {
  const data = validateTicketText(req.body);
  if (data.melding) return res.status(400).json(data);

  const { lastInsertRowid } = insertTicket.run(data.title, data.description);
  const ticket = getTicket.get(lastInsertRowid);
  return res.status(201).json(hasSupportAccess(req) ? ticket : { id: ticket.id });
});

// Oppdaterer en aktiv sak etter å ha sjekket tilgang, prioritet og tillatt statusovergang.
app.patch('/api/saker/:id', requireSupport, (req, res) => {
  const id = Number(req.params.id);
  if (!/^[1-9][0-9]*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
    return res.status(400).json({ melding: 'Ugyldig saksnummer.' });
  }

  const ticket = getTicket.get(id);
  if (!ticket) return res.status(404).json({ melding: 'Fant ikke saken.' });
  if (ticket.status === 'Avsluttet') {
    return res.status(409).json({ melding: 'Saken er allerede avsluttet.' });
  }

  const fields = req.body;
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    return res.status(400).json({ melding: 'Send feltene som skal endres.' });
  }

  const data = validateTicketText({ ...ticket, ...fields });
  if (data.melding) return res.status(400).json(data);

  const hasPriorityUpdate = Object.hasOwn(fields, 'prioritet'); //sjekker om feilds inneholder prioritet
  const priority = hasPriorityUpdate ? fields.prioritet : null; //lengere nede tolker sqlite null som at den skal beholde den lagrede prioriteten
  if (hasPriorityUpdate && !['Lav', 'Normal', 'Høy'].includes(priority)) {
    return res.status(400).json({ melding: 'Velg Lav, Normal eller Høy prioritet.' });
  }

  const status = Object.hasOwn(fields, 'status') ? fields.status : ticket.status;
  const nextStatus = ticket.status === 'Åpen' ? 'Pågår' : 'Avsluttet';
  if (status !== ticket.status && status !== nextStatus) {
    return res.status(400).json({ melding: 'Denne statusovergangen er ikke tillatt.' });
  }
//Return 409 hvis oppdateringen ikke treaff saken, for eksempel hvis statusen ble endret i mellomtiden
  const updatedTicket = updateTicket.get(data.title, data.description, status, priority, status, id, ticket.status);
  if (!updatedTicket) return res.status(409).json({ melding: 'Saken er endret. Last inn siden på nytt.' });
  return res.json(updatedTicket); //sender oppdaterte saken som JSON, hvor ticket.jsx leser svaret.
});

// Lytter bare på localhost. Nginx videresender nettleserens API-kall til denne porten.
app.listen(3000, '127.0.0.1', () => {
  console.log('API listening on http://127.0.0.1:3000');
});
