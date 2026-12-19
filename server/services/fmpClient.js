import fetch from "node-fetch";

const baseUrl = process.env.FMP_BASE_URL || "https://financialmodelingprep.com/stable";
const maxLimit = Number(process.env.FMP_LIMIT || 5);

function getApiKey() {
  return process.env.FMP_API_KEY;
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`FMP request failed: ${response.status} ${body} (url: ${url})`);
  }
  return response.json();
}

async function tryGetJson(url) {
  try {
    return await getJson(url);
  } catch (error) {
    console.warn(`FMP endpoint failed (will continue): ${error.message}`);
    return [];
  }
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

function toPercent(value) {
  const num = normalizeNumber(value);
  return num === null ? null : num * 100;
}

export async function fetchFmpAnnual(symbol) {
  const apiKey = getApiKey();
  if (!apiKey) {
    console.log("FMP: No API key configured, skipping FMP");
    return new Map();
  }

  const encoded = encodeURIComponent(symbol);
  const limit = Number.isFinite(maxLimit) && maxLimit > 0 ? Math.min(maxLimit, 5) : 5;
  
  const incomeUrl = `${baseUrl}/income-statement?symbol=${encoded}&period=annual&limit=${limit}&apikey=${apiKey}`;
  const cashFlowUrl = `${baseUrl}/cash-flow-statement?symbol=${encoded}&period=annual&limit=${limit}&apikey=${apiKey}`;
  const keyMetricsUrl = `${baseUrl}/key-metrics?symbol=${encoded}&period=annual&limit=${limit}&apikey=${apiKey}`;

  const [income, cashFlow, keyMetrics] = await Promise.all([
    tryGetJson(incomeUrl),
    tryGetJson(cashFlowUrl),
    tryGetJson(keyMetricsUrl)
  ]);

  const byYear = new Map();

  function upsert(year, partial) {
    if (!year) return;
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
      sharesOutstanding: normalizeNumber(item.sharesOutstanding),
      // FMP returns ratios as fractions (0.15); we store percents (15)
      roe: toPercent(item.returnOnEquity),
      roic: toPercent(item.returnOnInvestedCapital)
    });
  });

  return byYear;
}

// Trailing-twelve-month debt/equity ratio from FMP (plain ratio, e.g. 0.71)
export async function fetchDebtToEquityTtm(symbol) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return null;
  }
  const url = `${baseUrl}/ratios-ttm?symbol=${encodeURIComponent(symbol)}&apikey=${apiKey}`;
  const result = await tryGetJson(url);
  const item = Array.isArray(result) ? result[0] : null;
  return normalizeNumber(item?.debtToEquityRatioTTM);
}

// Trailing-twelve-month ROE from FMP (returned as a fraction, e.g. 0.15)
export async function fetchRoeTtm(symbol) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return null;
  }
  const url = `${baseUrl}/key-metrics-ttm?symbol=${encodeURIComponent(symbol)}&apikey=${apiKey}`;
  const result = await tryGetJson(url);
  const item = Array.isArray(result) ? result[0] : null;
  return toPercent(item?.returnOnEquityTTM);
}
