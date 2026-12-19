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

// XBRL concepts to try for each metric (in order of preference)
const METRIC_CONCEPTS = {
  revenue: [
    ["us-gaap", "Revenues"],
    ["us-gaap", "RevenueFromContractWithCustomerExcludingAssessedTax"],
    ["us-gaap", "SalesRevenueNet"],
    ["us-gaap", "SalesRevenueGoodsNet"],
    ["us-gaap", "SalesRevenueServicesNet"]
  ],
  netIncome: [
    ["us-gaap", "NetIncomeLoss"],
    ["us-gaap", "ProfitLoss"],
    ["us-gaap", "NetIncomeLossAvailableToCommonStockholdersBasic"]
  ],
  operatingCashFlow: [
    ["us-gaap", "NetCashProvidedByUsedInOperatingActivities"]
  ],
  capex: [
    ["us-gaap", "PaymentsToAcquirePropertyPlantAndEquipment"],
    ["us-gaap", "PaymentsToAcquireProductiveAssets"]
  ],
  equity: [
    ["us-gaap", "StockholdersEquity"],
    ["us-gaap", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"]
  ],
  operatingIncome: [
    ["us-gaap", "OperatingIncomeLoss"]
  ],
  pretaxIncome: [
    ["us-gaap", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest"],
    ["us-gaap", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"]
  ],
  incomeTax: [
    ["us-gaap", "IncomeTaxExpenseBenefit"]
  ],
  longTermDebt: [
    ["us-gaap", "LongTermDebtNoncurrent"],
    ["us-gaap", "LongTermDebt"]
  ],
  currentDebt: [
    ["us-gaap", "LongTermDebtCurrent"],
    ["us-gaap", "DebtCurrent"]
  ],
  cash: [
    ["us-gaap", "CashAndCashEquivalentsAtCarryingValue"]
  ],
  sharesOutstanding: [
    ["dei", "EntityCommonStockSharesOutstanding"],
    ["us-gaap", "CommonStockSharesOutstanding"],
    ["us-gaap", "WeightedAverageNumberOfSharesOutstandingBasic"],
    ["us-gaap", "WeightedAverageNumberOfDilutedSharesOutstanding"],
    ["us-gaap", "CommonStockSharesIssued"],
    ["us-gaap", "SharesOutstanding"]
  ]
};

function extractAnnualMetric(facts, conceptList) {
  const byYear = new Map();

  for (const [namespace, concept] of conceptList) {
    const conceptData = facts?.[namespace]?.[concept];
    if (!conceptData) {
      continue;
    }
    const units = conceptData.units;
    // Try USD first, then shares, then pure
    const valuesArray = units?.USD || units?.shares || units?.pure || [];
    
    // Collect data from this concept, picking most recent filing per year
    const conceptByYear = new Map();
    for (const item of valuesArray) {
      const form = item.form;
      // Accept annual forms (10-K for US, 40-F/20-F for foreign private issuers)
      const annualForms = ["10-K", "10-K/A", "40-F", "40-F/A", "20-F", "20-F/A"];
      if (!annualForms.includes(form)) {
        continue;
      }
      
      // Use end date year (period end) as the canonical year for the data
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
      
      const existing = conceptByYear.get(year);
      if (!existing || existing.filed < item.filed) {
        conceptByYear.set(year, { value, filed: item.filed });
      }
    }
    
    // Merge into main result, only filling gaps (don't override higher-priority concepts)
    for (const [year, data] of conceptByYear) {
      if (!byYear.has(year)) {
        byYear.set(year, data);
      }
    }
  }

  return byYear;
}

function extractAnnualShares(facts) {
  return extractAnnualMetric(facts, METRIC_CONCEPTS.sharesOutstanding);
}

async function fetchCompanyFacts(symbol) {
  const map = await loadTickerToCikMap();
  const cik = map.get(symbol.toUpperCase());
  if (!cik) {
    console.log(`SEC EDGAR: No CIK found for ${symbol}`);
    return null;
  }

  const paddedCik = padCik(cik);
  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${paddedCik}.json`;
  console.log(`SEC EDGAR: Fetching ${url}`);

  try {
    const data = await getJson(url);
    return data.facts;
  } catch (error) {
    console.error(`SEC EDGAR fetch failed for ${symbol}: ${error.message}`);
    return null;
  }
}

export async function fetchSharesOutstandingByYear(symbol) {
  const facts = await fetchCompanyFacts(symbol);
  if (!facts) {
    return new Map();
  }

  const sharesByYear = extractAnnualShares(facts);
  const result = new Map();
  for (const [year, entry] of sharesByYear) {
    result.set(year, entry.value);
  }
  
  console.log(`SEC EDGAR: Found shares for ${symbol}:`, Object.fromEntries(result));
  return result;
}

export async function fetchFundamentalsByYear(symbol) {
  const facts = await fetchCompanyFacts(symbol);
  if (!facts) {
    return new Map();
  }

  // Extract all metrics
  const revenueByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.revenue);
  const netIncomeByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.netIncome);
  const operatingCashFlowByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.operatingCashFlow);
  const capexByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.capex);
  const sharesByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.sharesOutstanding);
  const equityByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.equity);
  const operatingIncomeByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.operatingIncome);
  const pretaxIncomeByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.pretaxIncome);
  const incomeTaxByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.incomeTax);
  const longTermDebtByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.longTermDebt);
  const currentDebtByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.currentDebt);
  const cashByYear = extractAnnualMetric(facts, METRIC_CONCEPTS.cash);

  // Collect all years
  const allYears = new Set([
    ...revenueByYear.keys(),
    ...netIncomeByYear.keys(),
    ...operatingCashFlowByYear.keys(),
    ...capexByYear.keys(),
    ...sharesByYear.keys()
  ]);

  // Build result map
  const result = new Map();
  for (const year of allYears) {
    const revenue = revenueByYear.get(year)?.value ?? null;
    const netIncome = netIncomeByYear.get(year)?.value ?? null;
    const operatingCashFlow = operatingCashFlowByYear.get(year)?.value ?? null;
    const capex = capexByYear.get(year)?.value ?? null;
    const sharesOutstanding = sharesByYear.get(year)?.value ?? null;

    // Calculate free cash flow if we have both components
    let freeCashFlow = null;
    if (Number.isFinite(operatingCashFlow) && Number.isFinite(capex)) {
      freeCashFlow = operatingCashFlow - capex;
    }

    const get = (map) => map.get(year)?.value ?? null;

    result.set(year, {
      year,
      revenue,
      netIncome,
      freeCashFlow,
      sharesOutstanding,
      // Inputs used to calculate ROE / ROIC when FMP doesn't provide them
      equity: get(equityByYear),
      operatingIncome: get(operatingIncomeByYear),
      pretaxIncome: get(pretaxIncomeByYear),
      incomeTax: get(incomeTaxByYear),
      // null (not 0) when no debt tags exist, so D/E can fall back to FMP
      debt:
        get(longTermDebtByYear) === null && get(currentDebtByYear) === null
          ? null
          : (get(longTermDebtByYear) ?? 0) + (get(currentDebtByYear) ?? 0),
      cash: get(cashByYear)
    });
  }

  console.log(`SEC EDGAR: Found fundamentals for ${symbol}:`, 
    Array.from(result.values()).map(r => ({ year: r.year, rev: r.revenue, ni: r.netIncome, fcf: r.freeCashFlow, shares: r.sharesOutstanding }))
  );

  return result;
}
