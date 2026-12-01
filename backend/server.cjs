const express = require('express');
const { mkdirSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const databasefil = process.env.DATABASE_PATH || join(__dirname, 'data', 'saker.sqlite');
mkdirSync(dirname(databasefil), { recursive: true });
const db = new DatabaseSync(databasefil);

// Bruk en fil slik at sakene beholdes når Express starter på nytt.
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

const hentSaker = db.prepare('SELECT * FROM saker ORDER BY id DESC');
const hentSak = db.prepare('SELECT * FROM saker WHERE id = ?');
const opprettSak = db.prepare('INSERT INTO saker (tittel, beskrivelse) VALUES (?, ?)');

const oppdaterSak = db.prepare(`
  UPDATE saker
  SET tittel = ?, beskrivelse = ?, status = ?, endret = CURRENT_TIMESTAMP,
      avsluttet = CASE WHEN ? = 'Avsluttet' THEN CURRENT_TIMESTAMP ELSE NULL END
  WHERE id = ? AND status = ?
  RETURNING *
`);

function lesSakstekst(body) {
  const tittel = typeof body?.tittel === 'string' ? body.tittel.trim() : '';
  const beskrivelse = typeof body?.beskrivelse === 'string' ? body.beskrivelse.trim() : '';

  if (!tittel || !beskrivelse) {
    return { melding: 'Skriv inn både tittel og beskrivelse.' };
  }
  if (tittel.length > 120 || beskrivelse.length > 4000) {
    return { melding: 'Tittel kan ha maks 120 tegn og beskrivelse maks 4000 tegn.' };
  }
  return { tittel, beskrivelse };
}

const app = express();
app.use(express.json());

app.get('/api/helse', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/saker', (_req, res) => {
  res.json(hentSaker.all());
});

app.post('/api/saker', (req, res) => {
  const data = lesSakstekst(req.body);
  if (data.melding) return res.status(400).json(data);

  // Send data som parametere slik at brukerens tekst behandles som verdier.
  const { lastInsertRowid } = opprettSak.run(data.tittel, data.beskrivelse);
  return res.status(201).json(hentSak.get(lastInsertRowid));
});

app.patch('/api/saker/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!/^[1-9][0-9]*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
    return res.status(400).json({ melding: 'Ugyldig saksnummer.' });
  }

  const sak = hentSak.get(id);
  if (!sak) return res.status(404).json({ melding: 'Fant ikke saken.' });
  if (sak.status === 'Avsluttet') {
    return res.status(409).json({ melding: 'Saken er allerede avsluttet.' });
  }

  const felter = req.body;
  if (!felter || typeof felter !== 'object' || Array.isArray(felter)) {
    return res.status(400).json({ melding: 'Send feltene som skal endres.' });
  }

  const data = lesSakstekst({ ...sak, ...felter });
  if (data.melding) return res.status(400).json(data);

  const status = Object.hasOwn(felter, 'status') ? felter.status : sak.status;
  // En åpen sak må tas under behandling før support kan avslutte den.
  const nesteStatus = sak.status === 'Åpen' ? 'Pågår' : 'Avsluttet';
  if (status !== sak.status && status !== nesteStatus) {
    return res.status(400).json({ melding: 'Denne statusovergangen er ikke tillatt.' });
  }

  const endret = oppdaterSak.get(data.tittel, data.beskrivelse, status, status, id, sak.status);
  if (!endret) return res.status(409).json({ melding: 'Saken er endret. Last inn siden på nytt.' });
  return res.json(endret);
});

app.listen(3000, '127.0.0.1', () => {
  console.log('API kjører på http://127.0.0.1:3000');
});
