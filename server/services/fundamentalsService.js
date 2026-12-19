import { fetchFundamentalsByYear } from "./secEdgarClient.js";
import { fetchFmpAnnual, fetchRoeTtm, fetchDebtToEquityTtm } from "./fmpClient.js";

// ROE = net income / shareholders' equity
function calcRoe(row) {
  if (Number.isFinite(row.netIncome) && Number.isFinite(row.equity) && row.equity > 0) {
    return (row.netIncome / row.equity) * 100;
  }
  return null;
}

// Debt/equity = total debt / shareholders' equity (plain ratio)
function calcDebtToEquity(row) {
  if (Number.isFinite(row.debt) && Number.isFinite(row.equity) && row.equity > 0) {
    return row.debt / row.equity;
  }
  return null;
}

// ROIC = NOPAT / invested capital, where
// NOPAT = operating income * (1 - effective tax rate), invested capital = debt + equity - cash
function calcRoic(row) {
  if (!Number.isFinite(row.operatingIncome) || !Number.isFinite(row.equity)) {
    return null;
  }
  let taxRate = 0.21;
  if (Number.isFinite(row.incomeTax) && Number.isFinite(row.pretaxIncome) && row.pretaxIncome > 0) {
    taxRate = Math.min(Math.max(row.incomeTax / row.pretaxIncome, 0), 0.5);
  }
  const investedCapital = (row.debt || 0) + row.equity - (row.cash || 0);
  if (investedCapital <= 0) {
    return null;
  }
  return ((row.operatingIncome * (1 - taxRate)) / investedCapital) * 100;
}

export async function fetchFundamentals(symbol) {
  const byYear = new Map();

  // 1. Fetch from SEC EDGAR (primary source - free and comprehensive)
  try {
    const secData = await fetchFundamentalsByYear(symbol);
    for (const [year, data] of secData) {
      byYear.set(year, { ...data });
    }
    console.log(`SEC EDGAR: Got ${secData.size} years of data for ${symbol}`);
  } catch (error) {
    console.error(`SEC EDGAR failed for ${symbol}: ${error.message}`);
  }

  // 2. Fetch from FMP (supplement - may have additional data or fill gaps)
  try {
    const fmpData = await fetchFmpAnnual(symbol);
    for (const [year, data] of fmpData) {
      const existing = byYear.get(year) || { year };
      // Only fill in missing values from FMP
      byYear.set(year, {
        year,
        revenue: existing.revenue ?? data.revenue ?? null,
        netIncome: existing.netIncome ?? data.netIncome ?? null,
        freeCashFlow: existing.freeCashFlow ?? data.freeCashFlow ?? null,
        sharesOutstanding: existing.sharesOutstanding ?? data.sharesOutstanding ?? null,
        // Keep the SEC inputs for the ROE/ROIC fallback calculation
        equity: existing.equity ?? null,
        operatingIncome: existing.operatingIncome ?? null,
        pretaxIncome: existing.pretaxIncome ?? null,
        incomeTax: existing.incomeTax ?? null,
        debt: existing.debt ?? null,
        cash: existing.cash ?? null,
        roe: data.roe ?? null,
        roic: data.roic ?? null
      });
    }
    console.log(`FMP: Got ${fmpData.size} years of data for ${symbol}`);
  } catch (error) {
    console.error(`FMP failed for ${symbol}: ${error.message}`);
  }

  // Convert to sorted array
  const data = Array.from(byYear.values())
    .filter((entry) => entry.year)
    .sort((a, b) => b.year - a.year)
    .slice(0, 10);

  if (data.length === 0) {
    throw new Error(`No data available for ${symbol}`);
  }

  console.log(`Combined data for ${symbol}:`, data.map(r => ({
    year: r.year,
    rev: r.revenue ? "Y" : "-",
    ni: r.netIncome ? "Y" : "-",
    fcf: r.freeCashFlow ? "Y" : "-",
    shares: r.sharesOutstanding ? "Y" : "-"
  })));

  // ROE / ROIC: use FMP's value if present, otherwise calculate from SEC data
  for (const row of data) {
    row.roe = row.roe ?? calcRoe(row);
    row.roic = row.roic ?? calcRoic(row);
    row.debtToEquity = calcDebtToEquity(row);
    delete row.equity;
    delete row.operatingIncome;
    delete row.pretaxIncome;
    delete row.incomeTax;
    delete row.debt;
    delete row.cash;
  }

  // ROE / ROIC are reported once per firm: the most recent year that has a value
  const latest = (key) => data.find((row) => Number.isFinite(row[key]))?.[key] ?? null;
  // Prefer FMP's returnOnEquityTTM; otherwise fall back to the latest annual value
  const roe = (await fetchRoeTtm(symbol)) ?? latest("roe");
  const roic = latest("roic");
  // Debt/equity: calculated from SEC data first; FMP's TTM ratio only if SEC can't provide it
  const debtToEquity = latest("debtToEquity") ?? (await fetchDebtToEquityTtm(symbol));
  for (const row of data) {
    delete row.roe;
    delete row.roic;
    delete row.debtToEquity;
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
    roe,
    roic,
    debtToEquity,
    data
  };
}
