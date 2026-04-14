import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Losses() {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    id_produit: "",
    quantite: "",
    motif: "",
  });

  async function load() {
    setErr("");
    try {
      const [p, l] = await Promise.all([api("/products"), api("/losses")]);
      setProducts(Array.isArray(p) ? p : []);
      setRows(Array.isArray(l) ? l : []);
      if (!form.id_produit && p.length) setForm((f) => ({ ...f, id_produit: String(p[0].id) }));
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    const q = parseInt(form.quantite, 10);
    if (!Number.isFinite(q) || q < 1) {
      setErr("Quantité entière ≥ 1 requise.");
      return;
    }
    try {
      await api("/losses", {
        method: "POST",
        body: {
          date: form.date,
          id_produit: parseInt(form.id_produit, 10),
          quantite: q,
          motif: form.motif || "",
        },
      });
      setForm((f) => ({ ...f, quantite: "", motif: "" }));
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <>
      <h1 className="page-title">Pertes</h1>
      <p className="page-desc">
        Enregistrement des pertes (casse, péremption, etc.). Le stock est diminué ; une ligne est aussi écrite dans
        VENTES (prix 0, statut PERTE) et dans la feuille Excel <strong>PERTES</strong>.
      </p>
      {err && <div className="error">{err}</div>}

      <div className="card">
        <h2 className="card__title">Déclarer une perte</h2>
        <form onSubmit={submit}>
          <div className="grid">
            <div className="form-row">
              <label>Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Produit</label>
              <select value={form.id_produit} onChange={(e) => setForm({ ...form, id_produit: e.target.value })}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} — stock {Number(p.stock_calcule ?? 0).toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Quantité perdue</label>
              <input
                type="number"
                step="1"
                min="1"
                inputMode="numeric"
                value={form.quantite}
                onChange={(e) => setForm({ ...form, quantite: e.target.value })}
                required
              />
            </div>
            <div className="form-row" style={{ maxWidth: "100%" }}>
              <label>Motif (optionnel)</label>
              <input
                value={form.motif}
                onChange={(e) => setForm({ ...form, motif: e.target.value })}
                placeholder="Ex. casse, péremption…"
                style={{ maxWidth: "100%" }}
              />
            </div>
          </div>
          <button type="submit">Enregistrer la perte</button>
        </form>
      </div>

      <div className="card">
        <h2 className="card__title">Historique des pertes</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Qté</th>
                <th>Motif</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.date}</td>
                  <td>
                    {r.produit_nom || "—"} <span className="muted">(#{r.id_produit})</span>
                  </td>
                  <td>{r.quantite}</td>
                  <td>{r.motif || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="empty-state">Aucune perte enregistrée.</p>}
      </div>
    </>
  );
}
