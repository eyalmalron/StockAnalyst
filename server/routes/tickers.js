import express from "express";
import { addTicker, loadData, updateFundamentals } from "../storage/db.js";
import { fetchFundamentals } from "../services/fundamentalsService.js";

const router = express.Router();
const cacheTtlHours = Number(process.env.CACHE_TTL_HOURS || 24);
const tickerRegex = /^[A-Z]{1,5}$/;

function normalizeSymbol(symbol) {
  return symbol.trim().toUpperCase();
}

function isCacheFresh(entry) {
  if (!entry?.fetchedAt) {
    return false;
  }
  const fetchedAt = new Date(entry.fetchedAt).getTime();
  const ttlMs = cacheTtlHours * 60 * 60 * 1000;
  return Date.now() - fetchedAt < ttlMs;
}

router.get("/", async (req, res) => {
  const data = await loadData();
  res.json({ tickers: data.tickers });
});

router.post("/", async (req, res) => {
  try {
    const symbol = normalizeSymbol(req.body?.symbol || "");
    if (!tickerRegex.test(symbol)) {
      return res.status(400).json({ error: "Invalid ticker symbol." });
    }

    const data = await addTicker(symbol);
    const existing = data.fundamentals[symbol];

    if (existing && isCacheFresh(existing)) {
      return res.json({ symbol, fundamentals: existing });
    }

    const fundamentals = await fetchFundamentals(symbol);
    await updateFundamentals(symbol, fundamentals);
    return res.json({ symbol, fundamentals });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.get("/:symbol/fundamentals", async (req, res) => {
  try {
    const symbol = normalizeSymbol(req.params.symbol || "");
    if (!tickerRegex.test(symbol)) {
      return res.status(400).json({ error: "Invalid ticker symbol." });
    }

    const data = await loadData();
    const existing = data.fundamentals[symbol];

    if (existing && isCacheFresh(existing)) {
      return res.json({ symbol, fundamentals: existing });
    }

    const fundamentals = await fetchFundamentals(symbol);
    await updateFundamentals(symbol, fundamentals);
    return res.json({ symbol, fundamentals });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
