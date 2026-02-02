import React, { useState } from "react";

export default function TickerForm({ onSubmit, disabled }) {
  const [value, setValue] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = value.trim().toUpperCase();
    if (!trimmed) {
      return;
    }
    onSubmit(trimmed);
    setValue("");
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", gap: 12, alignItems: "center" }}>
      <input
        type="text"
        placeholder="Ticker (e.g. AAPL)"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={disabled}
        style={{ padding: "8px 12px", fontSize: 16, flex: 1 }}
      />
      <button type="submit" disabled={disabled} style={{ padding: "8px 16px", fontSize: 16 }}>
        Add Ticker
      </button>
    </form>
  );
}
