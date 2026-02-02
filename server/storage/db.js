import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataPath = path.join(__dirname, "data.json");

const emptyData = {
  tickers: [],
  fundamentals: {}
};

async function ensureDataFile() {
  try {
    await fs.access(dataPath);
  } catch {
    await fs.writeFile(dataPath, JSON.stringify(emptyData, null, 2));
  }
}

export async function loadData() {
  await ensureDataFile();
  const raw = await fs.readFile(dataPath, "utf-8");
  return JSON.parse(raw);
}

export async function saveData(data) {
  await fs.writeFile(dataPath, JSON.stringify(data, null, 2));
}

export async function addTicker(symbol) {
  const data = await loadData();
  if (!data.tickers.includes(symbol)) {
    data.tickers.push(symbol);
    data.tickers.sort();
    await saveData(data);
  }
  return data;
}

export async function updateFundamentals(symbol, fundamentals) {
  const data = await loadData();
  data.fundamentals[symbol] = fundamentals;
  await saveData(data);
  return data;
}
