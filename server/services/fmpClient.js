import fetch from "node-fetch";
import { fetchSharesOutstandingByYear } from "./secEdgarClient.js";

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

  // Fill in missing shares from SEC EDGAR
  const missingSharesYears = data.filter((row) => !Number.isFinite(row.sharesOutstanding));
  if (missingSharesYears.length > 0) {
    try {
      const secShares = await fetchSharesOutstandingByYear(symbol);
      for (const row of data) {
        if (!Number.isFinite(row.sharesOutstanding)) {
          const secValue = secShares.get(row.year);
          if (Number.isFinite(secValue)) {
            row.sharesOutstanding = secValue;
          }
        }
      }
    } catch (error) {
      console.error(`SEC EDGAR fallback failed for ${symbol}: ${error.message}`);
    }
  }

  // Compute revenue growth
  for (let i = 0; i < data.length; i += 1) {
    const current = data[i];
    const previous = data[i + 1];
    if (previous && Number.isFinite(current.revenue) && Number.isFinite(previous.revenue) && previous.revenue !== 0) {
      current.revenueGrowth = ((current.revenue - previous.revenue) / previous.revenue) * 100;
    } else {
      current.revenueGrowth = null;
    }
  }

  // Compute FCF per share
  for (const row of data) {
    if (
      Number.isFinite(row.freeCashFlow) &&
      Number.isFinite(row.sharesOutstanding) &&
      row.sharesOutstanding !== 0
    ) {
      row.freeCashFlowPerShare = row.freeCashFlow / row.sharesOutstanding;
    } else {
      row.freeCashFlowPerShare = null;
    }
  }

  // Compute FCF growth
  for (let i = 0; i < data.length; i += 1) {
    const current = data[i];
    const previous = data[i + 1];
    if (
      previous &&
      Number.isFinite(current.freeCashFlowPerShare) &&
      Number.isFinite(previous.freeCashFlowPerShare) &&
      previous.freeCashFlowPerShare !== 0
    ) {
      current.fcfGrowth = ((current.freeCashFlowPerShare - previous.freeCashFlowPerShare) / previous.freeCashFlowPerShare) * 100;
    } else {
      current.fcfGrowth = null;
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    data
  };
}
