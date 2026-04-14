const FALLBACK_API_ORIGIN = "http://127.0.0.1:8002";

/** Origine FastAPI (sans slash final). Surcharge : window.__SARDONIX_API_ORIGIN__ ; défaut injecté par esbuild (__API_ORIGIN_DEFAULT__). */
export function getApiOrigin() {
  if (typeof window !== "undefined" && window.__SARDONIX_API_ORIGIN__) {
    return String(window.__SARDONIX_API_ORIGIN__).replace(/\/$/, "");
  }
  try {
    // eslint-disable-next-line no-undef
    return String(__API_ORIGIN_DEFAULT__).replace(/\/$/, "");
  } catch {
    return FALLBACK_API_ORIGIN;
  }
}

const BASE = `${getApiOrigin()}/api/v1`;

function formatDetail(j) {
  if (j == null) return "";
  const d = j.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) {
    return d
      .map((x) => (typeof x === "object" && x.msg ? `${x.loc?.join?.(".") ?? ""}: ${x.msg}` : String(x)))
      .join(" ; ");
  }
  if (typeof d === "object") return JSON.stringify(d);
  return String(d);
}

async function parseBody(res) {
  const raw = await res.text();
  if (!raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      `Réponse API invalide (pas du JSON). Vérifiez que le serveur API (Hypercorn) tourne sur le même port que l’URL (${getApiOrigin()}). Début de la réponse : ${raw.slice(0, 200)}`
    );
  }
}

export async function api(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body && typeof options.body === "object" && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { ...options, headers });
  } catch (e) {
    throw new Error(
      `Connexion à l’API impossible (${getApiOrigin()}). Démarrez l’API : cd python-api puis python run_api.py — ou définissez window.__SARDONIX_API_ORIGIN__ dans index.html si l’API est sur un autre hôte/port.`
    );
  }
  if (!res.ok) {
    const fromSardonix = res.headers.get("X-Sardonix-Api") === "1";
    const raw = await res.text();
    let detail = `${res.status} ${res.statusText}`;
    try {
      if (raw.trim()) {
        const j = JSON.parse(raw);
        const msg = formatDetail(j);
        if (msg) detail = msg;
      }
    } catch {
      if (raw.trim()) detail = raw.slice(0, 200);
    }
    if (!fromSardonix && res.status === 401) {
      detail +=
        " — Si ce n’est pas une connexion volontaire, un autre service peut occuper ce port (ex. Windows/IIS). Lancez l’API SARDONIX : cd python-api puis python run_api.py (défaut http://127.0.0.1:8002) et alignez PUBLIC_API_URL ou window.__SARDONIX_API_ORIGIN__.";
    }
    if (res.status === 401 && !String(path).includes("/auth/login")) {
      detail += ` — URL d’API utilisée : ${getApiOrigin()}.`;
    }
    throw new Error(detail);
  }
  if (res.status === 204) return null;
  return parseBody(res);
}

export function setToken(t) {
  localStorage.setItem("token", t);
}

export function clearToken() {
  localStorage.removeItem("token");
}

export function isLoggedIn() {
  return !!localStorage.getItem("token");
}
