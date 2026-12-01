const express = require('express');

const app = express();

// React bruker denne ruten til å sjekke om API-et svarer.
app.get('/api/helse', (_req, res) => {
  res.json({ status: 'ok' });
});

app.listen(3000, '127.0.0.1', () => {
  console.log('API kjører på http://127.0.0.1:3000');
});