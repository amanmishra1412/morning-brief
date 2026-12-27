import express, { Request, Response } from "express";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  res.json({
    app: "Mini Morning Brief API",
    status: "running",
    stage: "Stage 1 - Initial Setup"
  });
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});

