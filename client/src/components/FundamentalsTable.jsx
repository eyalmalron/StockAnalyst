import React from "react";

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
    </div>
  );
}
