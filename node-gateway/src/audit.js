import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..", "..");
const logDir = path.join(root, "logs");
const logFile = path.join(logDir, "audit.jsonl");

export function appendAudit(entry) {
  try {
    if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
    const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n";
    fs.appendFileSync(logFile, line, "utf8");
  } catch {
    // ne pas faire échouer la requête si le journal est indisponible
  }
}
