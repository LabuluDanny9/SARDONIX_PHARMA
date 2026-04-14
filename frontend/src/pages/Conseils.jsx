import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Conseils() {
  const [q, setQ] = useState("");
  const [reco, setReco] = useState([]);
  const [aid, setAid] = useState([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setErr("");
    api("/settings/first-aid")
      .then((fa) => setAid(Array.isArray(fa) ? fa : []))
      .catch((e) => setErr(String(e?.message ?? e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const path = q.trim()
        ? `/settings/recommendations?q=${encodeURIComponent(q.trim())}`
        : "/settings/recommendations";
      api(path)
        .then((list) => setReco(Array.isArray(list) ? list : []))
        .catch((e) => setErr(String(e?.message ?? e)));
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <>
      <h1 className="page-title">Conseils &amp; premiers secours</h1>
      <p className="page-desc">
        Informations générales d’orientation —{" "}
        <strong>ne remplacent pas un avis médical ou une consultation</strong>.
      </p>

      <div className="card" style={{ borderLeft: "4px solid var(--color-primary)", marginBottom: "1rem" }}>
        <p className="muted" style={{ margin: 0 }}>
          En cas de doute, symptômes graves ou urgence : appelez le <strong>15</strong> (SAMU) ou le{" "}
          <strong>112</strong>. Ce module sert à structurer l’accueil en officine avant orientation vers un médecin ou un
          spécialiste.
        </p>
      </div>

      {err && <div className="error">{err}</div>}
      {loading && <p className="muted">Chargement…</p>}

      <div className="card">
        <h2 className="card__title">Recommandations selon symptômes (orientation)</h2>
        <div className="form-row" style={{ marginBottom: "1rem" }}>
          <label>Mots-clés (symptômes, mots du client)</label>
          <input
            className="search-input"
            style={{ maxWidth: "100%" }}
            placeholder="Ex. rhume, fièvre, ventre…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {reco.length === 0 ? (
          <p className="muted">Aucune fiche correspondante. Essayez d’autres mots ou videz la recherche.</p>
        ) : (
          <ul className="conseils-reco-list">
            {reco.map((r) => (
              <li key={r.id} className="conseils-reco-item">
                <h3>{r.titre}</h3>
                <p className="conseils-body">{r.conseils}</p>
                <p className="conseils-warn">
                  <strong>⚠️</strong> {r.avertissement}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2 className="card__title">Premiers secours (avant consultation experte)</h2>
        <p className="page-desc" style={{ marginTop: "-0.5rem" }}>
          Gestes simples en attendant un professionnel de santé — ne dispense pas les gestes réservés aux secouristes
          formés lorsque la situation l’exige.
        </p>
        {aid.length === 0 ? (
          <p className="muted">Aucun contenu chargé.</p>
        ) : (
          <div className="conseils-aid-grid">
            {aid.map((a) => (
              <article key={a.id} className="conseils-aid-card">
                <h3>{a.titre}</h3>
                <p className="muted">{a.situation}</p>
                <ol>
                  {a.etapes.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                <p className="conseils-warn">
                  <strong>Appeler les secours / consulter si :</strong> {a.appeler_si}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
