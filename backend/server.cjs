const express = require('express');
const { mkdirSync } = require('node:fs');
const { BlockList, isIPv4 } = require('node:net');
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

// Sjekk og oppdater tabellen i samme transaksjon hvis to oppstarter overlapper.
db.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
try {
  const kolonner = db.prepare('PRAGMA table_info(saker)').all();
  const harPrioritet = kolonner.some((kolonne) => kolonne.name === 'prioritet');

  if (!harPrioritet) {
    // En ny kolonne med standardverdi gir også gamle saker prioriteten Normal.
    db.exec(`
      ALTER TABLE saker
      ADD COLUMN prioritet TEXT NOT NULL DEFAULT 'Normal'
      CHECK (prioritet IN ('Lav', 'Normal', 'Høy'))
    `);
  }

  db.exec('COMMIT');
} catch (feil) {
  db.exec('ROLLBACK');
  throw feil;
}

const hentSaker = db.prepare('SELECT * FROM saker ORDER BY id DESC');
const hentSak = db.prepare('SELECT * FROM saker WHERE id = ?');
const opprettSak = db.prepare('INSERT INTO saker (tittel, beskrivelse) VALUES (?, ?)');

const oppdaterSak = db.prepare(`
  UPDATE saker
  SET tittel = ?, beskrivelse = ?, status = ?, prioritet = COALESCE(?, prioritet),
      endret = CURRENT_TIMESTAMP,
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

// Nginx overskriver X-Client-IP med klientens faktiske adresse.
const supportSubnett = process.env.SUPPORT_CLIENT_SUBNET;
const supportIp = process.env.SUPPORT_CLIENT_IP;
const supportAdresser = new BlockList();

if (supportSubnett) {
  const [nett, prefiks, ...resten] = supportSubnett.split('/');
  if (!isIPv4(nett) || !/^(?:[0-9]|[12][0-9]|3[0-2])$/.test(prefiks) || resten.length > 0) {
    throw new Error('SUPPORT_CLIENT_SUBNET må være et IPv4-subnett, for eksempel 192.168.10.0/28.');
  }
  supportAdresser.addSubnet(nett, Number(prefiks));
} else if (isIPv4(supportIp)) {
  supportAdresser.addAddress(supportIp);
}

function harSupporttilgang(req) {
  const klientIp = req.get('X-Client-IP');
  return isIPv4(klientIp) && supportAdresser.check(klientIp);
}

function krevSupport(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (!harSupporttilgang(req)) {
    return res.status(403).json({ melding: 'Denne handlingen krever supporttilgang.' });
  }
  return next();
}


const app = express();
app.use(express.json());

app.get('/api/helse', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/saker', krevSupport, (_req, res) => {
  res.json(hentSaker.all());
});

app.post('/api/saker', (req, res) => {
  const data = lesSakstekst(req.body);
  if (data.melding) return res.status(400).json(data);

  // Send data som parametere slik at brukerens tekst behandles som verdier.
  const { lastInsertRowid } = opprettSak.run(data.tittel, data.beskrivelse);
  const sak = hentSak.get(lastInsertRowid);
  return res.status(201).json(harSupporttilgang(req) ? sak : { id: sak.id });
});

app.patch('/api/saker/:id', krevSupport, (req, res) => {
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

  // Hvis skjemaet ikke sender prioritet, behold verdien som er lagret.
  const harNyPrioritet = Object.hasOwn(felter, 'prioritet');
  const prioritet = harNyPrioritet ? felter.prioritet : null;
  if (harNyPrioritet && !['Lav', 'Normal', 'Høy'].includes(prioritet)) {
    return res.status(400).json({ melding: 'Velg Lav, Normal eller Høy prioritet.' });
  }

  const status = Object.hasOwn(felter, 'status') ? felter.status : sak.status;
  // En åpen sak må tas under behandling før support kan avslutte den.
  const nesteStatus = sak.status === 'Åpen' ? 'Pågår' : 'Avsluttet';
  if (status !== sak.status && status !== nesteStatus) {
    return res.status(400).json({ melding: 'Denne statusovergangen er ikke tillatt.' });
  }

  const endret = oppdaterSak.get(data.tittel, data.beskrivelse, status, prioritet, status, id, sak.status);
  if (!endret) return res.status(409).json({ melding: 'Saken er endret. Last inn siden på nytt.' });
  return res.json(endret);
});

app.listen(3000, '127.0.0.1', () => {
  console.log('API kjører på http://127.0.0.1:3000');
});
