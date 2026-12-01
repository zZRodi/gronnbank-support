import { useState } from 'react';

export default function App() {
  const [melding, setMelding] = useState('');

  async function testApi() {
    try {
      const svar = await fetch('/api/helse');
      if (!svar.ok) throw new Error('API-kallet feilet');

      const data = await svar.json();
      setMelding(data.status === 'ok' ? 'API-et fungerer' : 'Uventet svar');
    } catch {
      setMelding('Fikk ikke svar fra API-et');
    }
  }

  return (
    <main>
      <header>
        <h1>GrønnBank brukerstøtte</h1>
      </header>
      <button type="button" onClick={testApi}>Test API</button>
      <p role="status">{melding}</p>
    </main>
  );
}