import React, { useEffect, useState } from "react";
import TickerForm from "./components/TickerForm.jsx";
import TickerList from "./components/TickerList.jsx";
import FundamentalsTable from "./components/FundamentalsTable.jsx";

const emptyFundamentals = { fetchedAt: null, data: [] };

export default function App() {
  const [tickers, setTickers] = useState([]);
  const [selectedSymbol, setSelectedSymbol] = useState("");
  const [fundamentals, setFundamentals] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadTickers() {
    const response = await fetch("/api/tickers");
    const payload = await response.json();
    setTickers(payload.tickers || []);
  }

  async function loadFundamentals(symbol) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/tickers/${symbol}/fundamentals`);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Failed to load fundamentals.");
      }
      setFundamentals((prev) => ({
        ...prev,
        [symbol]: payload.fundamentals || emptyFundamentals
      }));
      setSelectedSymbol(symbol);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddTicker(symbol) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/tickers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol })
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Failed to add ticker.");
      }
      setTickers((prev) => Array.from(new Set([...prev, payload.symbol])).sort());
      setFundamentals((prev) => ({
        ...prev,
        [payload.symbol]: payload.fundamentals || emptyFundamentals
      }));
      setSelectedSymbol(payload.symbol);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTickers().catch((err) => setError(err.message));
  }, []);

  const currentData = selectedSymbol ? fundamentals[selectedSymbol] : null;

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "Arial, sans-serif" }}>
      <h1>Stock Analyst</h1>
      <p>Track tickers and view the last 5 years of fundamentals.</p>

      <TickerForm onSubmit={handleAddTicker} disabled={loading} />

      {error ? <div style={{ color: "crimson", marginTop: 12 }}>{error}</div> : null}

      <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: 24, marginTop: 24 }}>
        <TickerList
          tickers={tickers}
          selected={selectedSymbol}
          onSelect={loadFundamentals}
        />
        <FundamentalsTable
          symbol={selectedSymbol}
          fundamentals={currentData}
          loading={loading}
        />
      </div>
    </div>
  );
}
