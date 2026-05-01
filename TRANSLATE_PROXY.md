Translate proxy setup (quick)

This project includes an optional server proxy at `server.js` to keep your
Google Cloud Translate API key off the browser. Follow these steps inside the
`islamic_webapp` folder.

Install dependencies:

```bash
npm init -y
npm install express node-fetch@2 cors
```

Set your API key and start the proxy (PowerShell example):

```powershell
setx TRANSLATE_API_KEY "YOUR_KEY_HERE"
node server.js
```

Or on macOS / Linux:

```bash
export TRANSLATE_API_KEY=YOUR_KEY_HERE
node server.js
```

By default the proxy listens on port 3000. The client will automatically
detect the proxy at `/translate/ping` and use `/translate` for translation
requests. If the proxy is unavailable the client falls back to asking for a
Google API key and calling the Google Translate v2 endpoint directly from the
browser (less secure).

Security note: Keep your API key secret and prefer the proxy for production.
