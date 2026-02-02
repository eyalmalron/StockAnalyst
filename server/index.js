import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import tickersRouter from "./routes/tickers.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/api/tickers", tickersRouter);

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
