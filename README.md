# PesaTrack (Web / PWA)

A mobile-first personal finance tracker for Tanzania (TZS). Built with React + Vite, with a small Node/Express server for the DSE market data proxy.

## Features
- **Expenses**: track spending in TZS, categorized (Food, Transport, Rent, etc.)
- **Assets**: track what you own (cash, bank, property, equipment, etc.)
- **Goals**: short-term and long-term goals with progress tracking
- **Investments**: track investments and monthly growth rate (month-over-month from value snapshots)
- **DSE Market Review**: refreshable Dar es Salaam Stock Exchange share prices
- **Cloud sync ready**: Firebase Auth + Firestore (configure in `src/firebase.js`)
- **Local demo mode**: works out of the box with localStorage when Firebase is not configured

## Run locally

```bash
npm install
npm run build
npm start
```

The server runs on `http://localhost:3001` and serves the built app + the `/api/market/dse` endpoint.

### Development
```bash
npm run dev:server   # start the API server on :3001
npm run dev          # start Vite dev server on :5173 (proxies /api to :3001)
```

## Firebase setup (for accounts + cloud sync)
1. Create a Firebase project at https://console.firebase.google.com
2. Enable **Authentication** (Email/Password and optionally Google)
3. Create a **Firestore Database**
4. Copy your web app config into `src/firebase.js` (replace the `YOUR_*` placeholders)
5. Rebuild/restart the app

When Firebase is not configured, the app runs in local demo mode and stores data in the browser.

## DSE market prices
The server endpoint `GET /api/market/dse` fetches public DSE market data from Mansa Markets (https://www.mansamarkets.com/tanzania) and caches it for 60 seconds. The UI auto-refreshes every 60 seconds and also has a manual refresh button.

**Note:** Prices are refreshable public market data and may be delayed. This is not a paid real-time feed and not investment advice. For official data see https://dse.co.tz.

## Tech
- React 19 + Vite
- Tailwind CSS (v4)
- Recharts
- Firebase (Auth + Firestore)
- Express + Cheerio (DSE data proxy)
