import fetch from "node-fetch";

const baseUrl = process.env.FMP_BASE_URL || "https://financialmodelingprep.com/stable";
const maxLimit = Number(process.env.FMP_LIMIT || 5);

function requireApiKey() {
  const apiKey = process.env.FMP_API_KEY;
  if (!apiKey) {
    throw new Error("FMP_API_KEY is not set.");
  }
  return apiKey;
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`FMP request failed: ${response.status} ${body} (url: ${url})`);
  }
  return response.json();
}

function getYear(item) {
  const yearStr = item.calendarYear || item.date?.slice(0, 4);
  return yearStr ? Number(yearStr) : null;
}

function normalizeNumber(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

export async function fetchFundamentals(symbol) {
  const apiKey = requireApiKey();
  const encoded = encodeURIComponent(symbol);

  const limit = Number.isFinite(maxLimit) && maxLimit > 0 ? Math.min(maxLimit, 5) : 5;
  const incomeUrl = `${baseUrl}/income-statement?symbol=${encoded}&period=annual&limit=${limit}&apikey=${apiKey}`;
  const cashFlowUrl = `${baseUrl}/cash-flow-statement?symbol=${encoded}&period=annual&limit=${limit}&apikey=${apiKey}`;
  const keyMetricsUrl = `${baseUrl}/key-metrics?symbol=${encoded}&period=annual&limit=${limit}&apikey=${apiKey}`;

  const [income, cashFlow, keyMetrics] = await Promise.all([
    getJson(incomeUrl),
    getJson(cashFlowUrl),
    getJson(keyMetricsUrl)
  ]);

  const byYear = new Map();

  function upsert(year, partial) {
    if (!year) {
      return;
    }
    const existing = byYear.get(year) || { year };
    byYear.set(year, { ...existing, ...partial });
  }

  income.forEach((item) => {
    const year = getYear(item);
    upsert(year, {
      revenue: normalizeNumber(item.revenue),
      netIncome: normalizeNumber(item.netIncome)
    });
  });

  cashFlow.forEach((item) => {
    const year = getYear(item);
    upsert(year, {
      freeCashFlow: normalizeNumber(item.freeCashFlow)
    });
  });

  keyMetrics.forEach((item) => {
    const year = getYear(item);
    upsert(year, {
      sharesOutstanding: normalizeNumber(item.sharesOutstanding)
    });
  });

  const data = Array.from(byYear.values())
    .filter((entry) => entry.year)
    .sort((a, b) => b.year - a.year)
    .slice(0, 10);

  return {
    fetchedAt: new Date().toISOString(),
    data
  };
}
