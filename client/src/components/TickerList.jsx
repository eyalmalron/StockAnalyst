import React from "react";

export default function TickerList({ tickers, selected, onSelect }) {
  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
      <h3>Tickers</h3>
      {tickers.length === 0 ? (
        <p style={{ color: "#666" }}>No tickers yet.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {tickers.map((symbol) => (
            <li key={symbol} style={{ marginBottom: 8 }}>
              <button
                type="button"
                onClick={() => onSelect(symbol)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "6px 10px",
                  borderRadius: 6,
                  border: symbol === selected ? "2px solid #333" : "1px solid #ccc",
                  background: symbol === selected ? "#f0f0f0" : "#fff",
                  cursor: "pointer"
                }}
              >
                {symbol}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
