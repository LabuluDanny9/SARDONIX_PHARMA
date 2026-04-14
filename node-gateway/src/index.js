import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import jwt from "jsonwebtoken";
import { appendAudit } from "./audit.js";

dotenv.config();

const PORT = Number(process.env.GATEWAY_PORT || 3000);
const PYTHON_URL = process.env.PYTHON_API_URL || "http://127.0.0.1:8002";
const JWT_SECRET = process.env.JWT_SECRET || "change-me-in-production-use-long-random-string";

const app = express();
app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"], credentials: true }));
app.use(express.json());

function userFromAuthHeader(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  try {
    const p = jwt.verify(token, JWT_SECRET);
    return typeof p.sub === "string" ? p.sub : null;
  } catch {
    return null;
  }
}

const proxy = createProxyMiddleware({
  target: PYTHON_URL,
  changeOrigin: true,
  pathRewrite: { "^/api": "/api" },
  on: {
    proxyReq(proxyReq, req) {
      const user = userFromAuthHeader(req.headers.authorization);
      appendAudit({
        method: req.method,
        path: req.originalUrl || req.url,
        user: user || "anonymous",
        via: "gateway",
      });
    },
    error(err, req, res) {
      console.error("Proxy error:", err.message);
      if (!res.headersSent) {
        res.status(502).json({ detail: "Service Python indisponible" });
      }
    },
  },
});

app.use("/api", proxy);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", gateway: true, python: PYTHON_URL });
});

app.listen(PORT, () => {
  console.log(`Passerelle Node sur http://127.0.0.1:${PORT} -> ${PYTHON_URL}`);
});
