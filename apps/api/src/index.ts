import "dotenv/config";
import cors from "cors";
import express, { Request, Response, NextFunction } from "express";
import instrumentsRouter from "./routes/instruments.routes";
import watchlistRouter from "./routes/watchlist.routes";
import briefRouter from "./routes/brief.routes";

const app = express();
const PORT = process.env.PORT || 4000;

const allowedOrigin = process.env.CORS_ORIGIN || "*";
app.use(
  cors({
    origin: allowedOrigin
  })
);
app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  res.json({
    app: "Mini Morning Brief API",
    status: "running"
  });
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.use("/instruments", instrumentsRouter);
app.use("/watchlist", watchlistRouter);
app.use("/brief", briefRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found." });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled server error:", err);
  res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});
