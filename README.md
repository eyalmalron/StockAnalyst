# Stock Analyst

Web app for tracking tickers and viewing 10-year fundamentals.

## Requirements
- Node.js 18+ (for built-in `fetch`)
- An FMP API key: https://site.financialmodelingprep.com/developer/docs

## Setup
1. Create `server/.env` from the template:
   - Copy `server/.env.example` to `server/.env`
   - Set `FMP_API_KEY`
2. Install dependencies:
   - `cd server && npm install`
   - `cd client && npm install`

## Run
- Start backend: `cd server && npm run dev`
- Start frontend: `cd client && npm run dev`
- Open: http://localhost:5173

## API
- `GET /api/tickers` -> list of tickers
- `POST /api/tickers` -> add ticker + fetch fundamentals
- `GET /api/tickers/:symbol/fundamentals` -> cached fundamentals
