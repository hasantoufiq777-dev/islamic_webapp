const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const API_KEY = process.env.TRANSLATE_API_KEY;

app.get('/translate/ping', (req, res) => {
  res.json({ ok: !!API_KEY });
});

app.post('/translate', async (req, res) => {
  if (!API_KEY) return res.status(500).json({ error: 'Server missing TRANSLATE_API_KEY' });

  const { q, source = 'ar', target = 'bn', format = 'text' } = req.body;
  if (!q || !Array.isArray(q)) return res.status(400).json({ error: 'Invalid q; expected array of strings' });

  try {
    const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(API_KEY)}`;
    const body = { q, source, target, format };

    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: 'Google API error', details: data });

    return res.json(data);
  } catch (err) {
    console.error('Translate proxy error', err);
    return res.status(500).json({ error: 'Translate proxy failure' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Translate proxy listening on ${PORT}`));
