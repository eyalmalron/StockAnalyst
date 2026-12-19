import React, { useState, useEffect } from "react";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});

const currencyPerShareFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const numberFormatter = new Intl.NumberFormat("en-US");

const percentFormatter = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

function formatValue(value, formatter) {
  if (value === null || value === undefined) {
    return "—";
  }
  return formatter.format(value);
}

function formatPercent(value) {
  if (value === null || value === undefined) {
    return "—";
  }
  return percentFormatter.format(value / 100);
}

export default function FundamentalsTable({ symbol, fundamentals, loading }) {
  if (!symbol) {
    return (
      <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
        <h3>Fundamentals</h3>
        <p style={{ color: "#666" }}>Select a ticker to view fundamentals.</p>
      </div>
    );
  }

  if (loading && !fundamentals) {
    return (
      <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
        <h3>Fundamentals</h3>
        <p style={{ color: "#666" }}>Loading fundamentals...</p>
      </div>
    );
  }

  const rows = fundamentals?.data || [];

  // Calculate median FCF growth rate
  const fcfGrowths = rows
    .map((r) => r.fcfGrowth)
    .filter((g) => g !== null && g !== undefined && Number.isFinite(g))
    .sort((a, b) => a - b);

  let calculatedMedianGrowthRate = null;
  if (fcfGrowths.length > 0) {
    const mid = Math.floor(fcfGrowths.length / 2);
    calculatedMedianGrowthRate =
      fcfGrowths.length % 2 === 0
        ? (fcfGrowths[mid - 1] + fcfGrowths[mid]) / 2
        : fcfGrowths[mid];
  }

  // State for editable growth rate
  const [growthRateInput, setGrowthRateInput] = useState("");

  // Reset growth rate when symbol or data changes
  useEffect(() => {
    if (calculatedMedianGrowthRate !== null) {
      setGrowthRateInput(calculatedMedianGrowthRate.toFixed(1));
    } else {
      setGrowthRateInput("");
    }
  }, [symbol, fundamentals]);

  // Parse the user's input for calculation
  const userGrowthRate = parseFloat(growthRateInput);
  const effectiveGrowthRate = Number.isFinite(userGrowthRate) ? userGrowthRate : null;

  // Calculate 5-year estimated FCF per share
  const lastYearFCFPerShare = rows[0]?.freeCashFlowPerShare;
  let estimatedFCFPerShare5Years = null;
  if (
    effectiveGrowthRate !== null &&
    lastYearFCFPerShare !== null &&
    lastYearFCFPerShare !== undefined &&
    Number.isFinite(lastYearFCFPerShare)
  ) {
    estimatedFCFPerShare5Years = lastYearFCFPerShare * Math.pow(1 + effectiveGrowthRate / 100, 5);
  }

  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
      <h3>Fundamentals (last 5 years) for {symbol}</h3>
      {rows.length === 0 ? (
        <p style={{ color: "#666" }}>No data available yet.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                Year
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                Revenue
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                Revenue Growth
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                Net Income
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                Free Cash Flow
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                FCF Per Share
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                FCF Growth
              </th>
              <th style={{ textAlign: "right", borderBottom: "1px solid #ccc", padding: "6px 4px" }}>
                Shares Outstanding
              </th>

            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.year}>
                <td style={{ padding: "6px 4px" }}>{row.year}</td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatValue(row.revenue, currencyFormatter)}
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatPercent(row.revenueGrowth)}
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatValue(row.netIncome, currencyFormatter)}
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatValue(row.freeCashFlow, currencyFormatter)}
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatValue(row.freeCashFlowPerShare, currencyPerShareFormatter)}
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatPercent(row.fcfGrowth)}
                </td>
                <td style={{ padding: "6px 4px", textAlign: "right" }}>
                  {formatValue(row.sharesOutstanding, numberFormatter)}
                </td>

              </tr>
            ))}
          </tbody>
        </table>
      )}

      {rows.length > 0 && (
        <div style={{ display: "flex", gap: 40, marginTop: 16 }}>
          <div>
            <div style={{ color: "#666", fontSize: 12, marginBottom: 4 }}>ROE</div>
            <div style={{ fontSize: 18, fontWeight: 500 }}>{formatPercent(fundamentals?.roe)}</div>
          </div>
          <div>
            <div style={{ color: "#666", fontSize: 12, marginBottom: 4 }}>ROIC</div>
            <div style={{ fontSize: 18, fontWeight: 500 }}>{formatPercent(fundamentals?.roic)}</div>
          </div>
          <div>
            <div style={{ color: "#666", fontSize: 12, marginBottom: 4 }}>Debt/Equity</div>
            <div style={{ fontSize: 18, fontWeight: 500 }}>
              {fundamentals?.debtToEquity === null || fundamentals?.debtToEquity === undefined
                ? "—"
                : fundamentals.debtToEquity.toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            backgroundColor: "#f9f9f9",
            borderRadius: 8,
            border: "1px solid #e0e0e0"
          }}
        >
          <h4 style={{ margin: "0 0 12px 0" }}>FCF Projections</h4>
          <div style={{ display: "flex", gap: 40 }}>
            <div>
              <div style={{ color: "#666", fontSize: 12, marginBottom: 4 }}>
                Growth Rate (%)
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input
                  type="number"
                  step="0.1"
                  value={growthRateInput}
                  onChange={(e) => setGrowthRateInput(e.target.value)}
                  style={{
                    width: 80,
                    padding: "4px 8px",
                    fontSize: 16,
                    fontWeight: 500,
                    border: "1px solid #ccc",
                    borderRadius: 4,
                    textAlign: "right"
                  }}
                />
                <span style={{ fontSize: 16, fontWeight: 500 }}>%</span>
              </div>
            </div>
            <div>
              <div style={{ color: "#666", fontSize: 12, marginBottom: 4 }}>
                5 Year Est. FCF Per Share
              </div>
              <div style={{ fontSize: 18, fontWeight: 500 }}>
                {formatValue(estimatedFCFPerShare5Years, currencyPerShareFormatter)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
