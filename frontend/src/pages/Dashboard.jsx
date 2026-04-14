import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api.js";
import { formatFc } from "../currency.js";

const GREEN = "#2E7D32";
const POLL_MS = 8000;

function formatTime(ts) {
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return "—";
  }
}

function formatDateTime(ts) {
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function feedSignature(rows) {
  if (!rows || rows.length === 0) return "";
  const r = rows[0];
  return `${r.at}|${r.id_produit}|${r.total}`;
}

export default function Dashboard() {
  const [live, setLive] = useState(null);
  const [err, setErr] = useState("");
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [toast, setToast] = useState(null);
  const [newRowKeys, setNewRowKeys] = useState(new Set());
  const prevSigRef = useRef("");
  const toastTimerRef = useRef(null);

  const load = useCallback(() => {
    setErr("");
    return api("/stats/live")
      .then((d) => {
        setLive(d);
        const sig = feedSignature(d.recent_feed);
        if (prevSigRef.current && sig && sig !== prevSigRef.current && d.recent_feed?.[0]) {
          const r = d.recent_feed[0];
          setToast(`Vente enregistrée : ${r.produit_nom}`);
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => setToast(null), 5000);
          const k = `${r.at}-${r.id_produit}`;
          setNewRowKeys((prev) => new Set([...prev, k]));
          setTimeout(() => {
            setNewRowKeys((prev) => {
              const n = new Set(prev);
              n.delete(k);
              return n;
            });
          }, 2000);
        }
        prevSigRef.current = sig;
      })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const clock = useMemo(() => {
    return new Date(nowTick).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }, [nowTick]);

  const chartData = useMemo(() => {
    if (!live?.ventes_par_heure) return [];
    return live.ventes_par_heure.map((p) => ({
      label: `${p.hour}h`,
      ca: Math.round(p.ca * 100) / 100,
      ventes: p.ventes,
      hour: p.hour,
    }));
  }, [live]);

  const chartSlice = useMemo(() => {
    if (!chartData.length) return [];
    const busy = chartData.filter((x) => x.ca > 0 || x.ventes > 0);
    if (busy.length === 0) return chartData.filter((x) => x.hour >= 8 && x.hour <= 20);
    const minH = Math.min(...busy.map((x) => x.hour));
    const maxH = Math.max(...busy.map((x) => x.hour));
    const lo = Math.max(0, minH - 1);
    const hi = Math.min(23, maxH + 1);
    return chartData.filter((x) => x.hour >= lo && x.hour <= hi);
  }, [chartData]);

  if (err && !live) return <div className="error">{err}</div>;
  if (!live) return <p className="muted dashboard-loading">Chargement du tableau de bord vivant…</p>;

  const kpis = [
    {
      icon: "💰",
      label: "CA du jour",
      value: formatFc(live.ca_jour),
      sub: "Total ventes aujourd’hui",
    },
    {
      icon: "🧾",
      label: "Transactions",
      value: String(live.transactions_jour),
      sub: "Lignes de vente (jour)",
    },
    {
      icon: "⚠️",
      label: "Stock critique",
      value: String(live.stock_critique),
      sub: "Produits en rupture / stock ≤ 0",
    },
    {
      icon: "🔥",
      label: "Top produit",
      value: live.top_produit_jour?.nom ?? "—",
      sub: live.top_produit_jour
        ? formatFc(live.top_produit_jour.ca, { minimumFractionDigits: 0, maximumFractionDigits: 0 })
        : "Aucune vente aujourd’hui",
    },
    {
      icon: "📊",
      label: "CA 7 jours",
      value: formatFc(live.ca_7_jours),
      sub: "Glissant (7 derniers jours)",
    },
    {
      icon: "🛒",
      label: "Panier moyen",
      value:
        live.transactions_jour > 0
          ? formatFc(live.panier_moyen_jour)
          : "—",
      sub: "CA ÷ transactions (jour)",
    },
  ];

  return (
    <div className="dashboard-live">
      {toast && (
        <div className="dashboard-toast" role="status">
          <span className="dashboard-toast__icon" aria-hidden>
            ✓
          </span>
          {toast}
        </div>
      )}

      <header className="dashboard-live-header">
        <div className="dashboard-live-header__left">
          <span className={`dashboard-status ${err ? "dashboard-status--off" : ""}`}>
            <span className="dashboard-status__dot" aria-hidden />
            {err ? "Hors ligne" : "En ligne"}
          </span>
          <span className="dashboard-live-header__clock" title="Heure locale">
            🕒 {clock}
          </span>
          {live.heures_mode === "reparti" && (
            <span className="dashboard-badge dashboard-badge--muted">Heures estimées (Excel sans heure)</span>
          )}
        </div>
        <div className="dashboard-live-header__notify">
          {live.notifications.length === 0 ? (
            <span className="muted">Aucune alerte</span>
          ) : (
            <ul className="dashboard-notify-list">
              {live.notifications.slice(0, 5).map((n, i) => (
                <li key={i} className={`dashboard-notify-item dashboard-notify-item--${n.type}`}>
                  {n.type === "rupture" ? "🔴" : "🔔"} {n.message}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="dashboard-live-header__meta">
          <span className="muted">MAJ auto · {POLL_MS / 1000}s</span>
          {err && <span className="dashboard-inline-error">{err}</span>}
        </div>
      </header>

      <h1 className="page-title">Dashboard temps réel</h1>
      <p className="page-desc">
        Ventes, stock et tendances — actualisation automatique. Serveur : {formatDateTime(live.server_time)}.{" "}
        <span className="muted">
          Les montants affichés (CA, panier, flux) proviennent du fichier Excel : chaque ligne = quantité × prix
          unitaire, arrondie à 2 décimales puis additionnée (comme une caisse).
        </span>
      </p>

      <div className="kpi-grid dashboard-kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className="kpi-card kpi-card--live">
            <span className="kpi-card__icon" aria-hidden>
              {k.icon}
            </span>
            <div className="kpi-card__label">{k.label}</div>
            <div className="kpi-card__value kpi-card__value--wrap">{k.value}</div>
            <div className="kpi-card__sub muted">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="dashboard-live-grid">
        <section className="card dashboard-chart-card">
          <h2 className="card__title">Ventes par heure (jour en cours)</h2>
          <p className="page-desc" style={{ marginTop: "-0.5rem" }}>
            Courbe du chiffre d’affaires — mise à jour toutes les {POLL_MS / 1000} s. La somme des points du graphique
            correspond au CA du jour ;{" "}
            {live.heures_mode === "reparti"
              ? "la répartition par heure est indicative (dates sans heure dans Excel)."
              : "les heures viennent des horodatages enregistrés."}
          </p>
          {chartSlice.length === 0 ? (
            <p className="empty-state">Pas de ventes aujourd’hui.</p>
          ) : (
            <div className="chart-box-inner dashboard-chart-inner">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSlice} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [`${v} FC`, "CA"]} labelFormatter={(l) => `Heure ${l}`} />
                  <Line
                    type="monotone"
                    dataKey="ca"
                    stroke={GREEN}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                    name="CA"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card dashboard-feed-card">
          <h2 className="card__title">Flux des ventes</h2>
          <p className="page-desc" style={{ marginTop: "-0.5rem" }}>
            Dernières lignes enregistrées (Excel)
          </p>
          <div className="table-wrap dashboard-feed-table">
            <table className="data-table">

              <thead>

                <tr>

                  <th>Heure</th>

                  <th>Produit</th>

                  <th>Qté</th>

                  <th>Total</th>

                </tr>

              </thead>

              <tbody>

                {live.recent_feed.length === 0 ? (

                  <tr>

                    <td colSpan={4} className="empty-state">

                      Aucune vente.

                    </td>

                  </tr>

                ) : (

                  live.recent_feed.map((r) => {

                    const k = `${r.at}-${r.id_produit}`;

                    const isNew = newRowKeys.has(k);

                    return (

                      <tr key={k} className={isNew ? "feed-row feed-row--pulse" : ""}>

                        <td>{formatTime(r.at)}</td>

                        <td>{r.produit_nom}</td>

                        <td>{r.quantite}</td>

                        <td>{formatFc(r.total)}</td>

                      </tr>

                    );

                  })

                )}

              </tbody>

            </table>

          </div>

        </section>

      </div>



      <div className="dashboard-stock-analysis">

        <section className="card">

          <h2 className="card__title">Stock intelligent</h2>

          <div className="dashboard-stock-tiers">

            <div className="dashboard-tier dashboard-tier--danger">

              <span className="dashboard-tier__icon">🔴</span>

              <div className="dashboard-tier__label">Critique</div>

              <div className="dashboard-tier__value">{live.stock_critique}</div>

              <div className="muted">Rupture ou stock ≤ 0</div>

            </div>

            <div className="dashboard-tier dashboard-tier--warn">

              <span className="dashboard-tier__icon">🟡</span>

              <div className="dashboard-tier__label">Faible</div>

              <div className="dashboard-tier__value">{live.stock_faible}</div>

              <div className="muted">Sous le seuil</div>

            </div>

            <div className="dashboard-tier dashboard-tier--ok">

              <span className="dashboard-tier__icon">🟢</span>

              <div className="dashboard-tier__label">OK</div>

              <div className="dashboard-tier__value">{live.stock_ok}</div>

              <div className="muted">Au-dessus du seuil</div>

            </div>

          </div>

        </section>



        <section className="card dashboard-ia-card">

          <h2 className="card__title">Analyse rapide</h2>

          <p className="page-desc" style={{ marginTop: "-0.5rem" }}>

            Comparaison 7 jours (courant) vs 7 jours précédents — volumes vendus

          </p>

          <div className="dashboard-ia-widgets">

            <div className="dashboard-ia-widget">

              <div className="dashboard-ia-widget__title">📈 Tendance hausse</div>

              {live.tendance_hausse ? (

                <>

                  <p className="dashboard-ia-widget__main">{live.tendance_hausse.nom}</p>

                  <p className="dashboard-ia-widget__delta dashboard-ia-widget__delta--up">

                    +{live.tendance_hausse.delta_pct.toFixed(0)} % vs période précédente

                  </p>

                </>

              ) : (

                <p className="muted">Pas assez de données.</p>

              )}

            </div>

            <div className="dashboard-ia-widget">

              <div className="dashboard-ia-widget__title">📉 Tendance baisse</div>

              {live.tendance_baisse ? (

                <>

                  <p className="dashboard-ia-widget__main">{live.tendance_baisse.nom}</p>

                  <p className="dashboard-ia-widget__delta dashboard-ia-widget__delta--down">

                    {live.tendance_baisse.delta_pct.toFixed(0)} % vs période précédente

                  </p>

                </>

              ) : (

                <p className="muted">Pas assez de données.</p>

              )}

            </div>

            <div className="dashboard-ia-widget dashboard-ia-widget--wide">

              <div className="dashboard-ia-widget__title">⚠️ Prévision rupture (&lt; 21 j. de stock)</div>

              {live.previsions_rupture.length === 0 ? (

                <p className="muted">Aucun produit à risque identifié (ou pas de ventes sur 30 j.).</p>

              ) : (

                <ul className="dashboard-forecast-list">

                  {live.previsions_rupture.map((p) => (

                    <li key={p.id_produit}>

                      <strong>{p.nom}</strong> — stock {p.stock.toFixed(1)} —{" "}

                      {p.jours_restants != null ? `~${p.jours_restants} j.` : "—"}

                    </li>

                  ))}

                </ul>

              )}

            </div>

          </div>

        </section>

      </div>

    </div>

  );

}
