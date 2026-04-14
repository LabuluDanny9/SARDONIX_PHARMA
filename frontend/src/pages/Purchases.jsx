import { useEffect, useState } from "react";
import { api } from "../api.js";
import { CURRENCY_SYMBOL, formatFc } from "../currency.js";

export default function Purchases() {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    id_produit: "",
    quantite: "",
    prix_unitaire: "",
  });

  async function load() {
    try {
      const [p, a] = await Promise.all([api("/products"), api("/purchases")]);
      setProducts(p);
      setRows(a);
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
      await api("/purchases", {
        method: "POST",
        body: {
          date: form.date,
          id_produit: parseInt(form.id_produit, 10),
          quantite: q,
          prix_unitaire: parseFloat(form.prix_unitaire),
        },
      });
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <>
      <h1 className="page-title">Achats</h1>
      <p className="page-desc">Réapprovisionnement et historique des entrées stock.</p>
      {err && <div className="error">{err}</div>}
      <div className="card">
        <h2 className="card__title">Enregistrer un achat</h2>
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
                    {p.id} — {p.nom}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Quantité</label>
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
            <div className="form-row">
              <label>Prix unitaire ({CURRENCY_SYMBOL})</label>
              <input
                type="number"
                step="0.01"
                value={form.prix_unitaire}
                onChange={(e) => setForm({ ...form, prix_unitaire: e.target.value })}
                required
              />
            </div>
          </div>
          <button type="submit">Valider</button>
        </form>
      </div>
      <div className="card">
        <h2 className="card__title">Historique</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>ID produit</th>
                <th>Qté</th>
                <th>P.U. ({CURRENCY_SYMBOL})</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.date}</td>
                  <td>{r.id_produit}</td>
                  <td>{r.quantite}</td>
                  <td>{formatFc(r.prix_unitaire)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
