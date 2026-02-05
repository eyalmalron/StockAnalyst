# Stock Analyst

Web app for tracking tickers and viewing fundamental data (last 5 years).

## Requirements
- Node.js 18+ (for built-in `fetch`)
- An FMP API key: https://site.financialmodelingprep.com/developer/docs

## Data Sources
- **FMP (Financial Modeling Prep)**: Revenue, net income, free cash flow, and shares outstanding
- **SEC EDGAR (fallback)**: Historical shares outstanding per year from 10-K filings when FMP doesn't provide it

## Setup
1. Create `server/.env` from the template:
   - Copy `server/.env.example` to `server/.env`
   - Set `FMP_API_KEY`
   - Optionally set `SEC_USER_AGENT` (defaults to `StockAnalyst/1.0 (contact@example.com)`)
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

## Notes

### SEC EDGAR Integration
The app uses SEC EDGAR XBRL company facts API as a fallback for historical shares outstanding data. The SEC requires:
- A `User-Agent` header with contact information (set via `SEC_USER_AGENT` env var)
- Rate limiting: avoid more than 10 requests per second

### FMP Free Tier Limits
- Maximum 5 years of data per request
- Some tickers may not be available on the free plan
