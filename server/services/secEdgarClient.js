import fetch from "node-fetch";

const SEC_USER_AGENT = process.env.SEC_USER_AGENT || "StockAnalyst/1.0 (contact@example.com)";

let tickerToCikMap = null;

async function getJson(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": SEC_USER_AGENT,
      "Accept": "application/json"
    }
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`SEC request failed: ${response.status} ${body} (url: ${url})`);
  }
  return response.json();
}

async function loadTickerToCikMap() {
  if (tickerToCikMap) {
    return tickerToCikMap;
  }
  const url = "https://www.sec.gov/files/company_tickers.json";
  const data = await getJson(url);
  tickerToCikMap = new Map();
  for (const key of Object.keys(data)) {
    const entry = data[key];
    const ticker = entry.ticker?.toUpperCase();
    const cik = entry.cik_str;
    if (ticker && cik) {
      tickerToCikMap.set(ticker, String(cik));
    }
  }
  return tickerToCikMap;
}

function padCik(cik) {
  return String(cik).padStart(10, "0");
}

function normalizeNumber(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

function extractAnnualShares(facts) {
  const byYear = new Map();

  const possibleKeys = [
    ["dei", "EntityCommonStockSharesOutstanding"],
    ["us-gaap", "CommonStockSharesOutstanding"]
  ];

  for (const [namespace, concept] of possibleKeys) {
    const conceptData = facts?.[namespace]?.[concept];
    if (!conceptData) {
      continue;
    }
    const units = conceptData.units;
    const sharesArray = units?.shares || units?.pure || [];
    for (const item of sharesArray) {
      const form = item.form;
      if (form !== "10-K" && form !== "10-K/A") {
        continue;
      }
      const endDate = item.end;
      if (!endDate) {
        continue;
      }
      const year = Number(endDate.slice(0, 4));
      if (!Number.isFinite(year)) {
        continue;
      }
      const value = normalizeNumber(item.val);
      if (value === null) {
        continue;
      }
      const existing = byYear.get(year);
      if (!existing || existing.filed < item.filed) {
        byYear.set(year, { value, filed: item.filed });
      }
    }
  }

  return byYear;
}

export async function fetchSharesOutstandingByYear(symbol) {
  const map = await loadTickerToCikMap();
  const cik = map.get(symbol.toUpperCase());
  if (!cik) {
    return new Map();
  }

  const paddedCik = padCik(cik);
  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${paddedCik}.json`;

  let facts;
  try {
    const data = await getJson(url);
    facts = data.facts;
  } catch (error) {
    console.error(`SEC EDGAR fetch failed for ${symbol}: ${error.message}`);
    return new Map();
  }

  if (!facts) {
    return new Map();
  }

  const sharesByYear = extractAnnualShares(facts);
  const result = new Map();
  for (const [year, entry] of sharesByYear) {
    result.set(year, entry.value);
  }
  return result;
}
