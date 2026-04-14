import { useEffect, useState } from "react";
import { api } from "../api.js";

function stockBadge(p) {
  const low = p.alerte_seuil || Number(p.stock_calcule ?? 0) <= 0;
  return low ? (
    <span className="badge badge--danger">Stock faible</span>
  ) : (
    <span className="badge badge--ok">OK</span>
  );
}

export default function Stock() {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setErr("");
    setLoading(true);
    api("/products")
      .then((list) => setRows(Array.isArray(list) ? list : []))
      .catch((e) => setErr(String(e?.message ?? e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <h1 className="page-title">Stock</h1>
      <p className="page-desc">Vue synthétique des stocks avec alertes visuelles (seuil et rupture).</p>
      {err && <div className="error">{err}</div>}
      {loading && <p className="muted">Chargement…</p>}
      <div className="card">
        <h2 className="card__title">État des stocks</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Produit</th>
                <th>Stock actuel</th>
                <th>Seuil</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const low = r.alerte_seuil || Number(r.stock_calcule ?? 0) <= 0;
                return (
                  <tr key={r.id} className={low ? "row--danger" : "row--ok"}>
                    <td>{r.id}</td>
                    <td>{r.nom}</td>
                    <td>{Number(r.stock_calcule ?? 0).toFixed(2)}</td>
                    <td>{r.seuil}</td>
                    <td>{stockBadge(r)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 && !err && <p className="empty-state">Aucun produit.</p>}
      </div>
    </>
  );
}
