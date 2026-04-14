import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { CURRENCY_SYMBOL, formatFc } from "../currency.js";

function statusLabel(p) {
  const low = p.alerte_seuil || Number(p.stock_calcule ?? 0) <= 0;
  return low ? (
    <span className="badge badge--danger">Stock faible</span>
  ) : (
    <span className="badge badge--ok">OK</span>
  );
}

export default function Products() {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [form, setForm] = useState({ nom: "", prix: "", stock_initial: "", seuil: "", categorie: "" });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ prix: "", categorie: "" });
  const [saving, setSaving] = useState(false);

  async function load() {
    setErr("");
    setLoading(true);
    try {
      const list = await api("/products");
      setRows(Array.isArray(list) ? list : []);
      if (!Array.isArray(list)) {
        setErr("Format de réponse inattendu (liste de produits attendue).");
      }
    } catch (e) {
      setErr(String(e?.message ?? e));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const categories = useMemo(() => {
    const s = new Set();
    for (const r of rows) {
      const c = String(r.categorie ?? "").trim();
      if (c) s.add(c);
    }
    return [...s].sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const cf = catFilter.trim().toLowerCase();
    return rows.filter((r) => {
      const nomOk = !s || String(r.nom ?? "").toLowerCase().includes(s) || String(r.id).includes(s);
      const cat = String(r.categorie ?? "").toLowerCase();
      const catOk = !cf || cat === cf;
      return nomOk && catOk;
    });
  }, [rows, q, catFilter]);

  function startEdit(r) {
    setEditingId(r.id);
    setEditForm({
      prix: String(r.prix ?? ""),
      categorie: String(r.categorie ?? ""),
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm({ prix: "", categorie: "" });
  }

  async function saveEdit() {
    if (editingId == null) return;
    const pu = parseFloat(String(editForm.prix).replace(",", "."), 10);
    if (!Number.isFinite(pu) || pu <= 0) {
      setErr("Indiquez un prix de vente unitaire strictement positif.");
      return;
    }
    setErr("");
    setSaving(true);
    try {
      await api("/products/" + editingId, {
        method: "PUT",
        body: {
          prix: pu,
          categorie: editForm.categorie.trim(),
        },
      });
      cancelEdit();
      await load();
    } catch (ex) {
      setErr(String(ex?.message ?? ex));
    } finally {
      setSaving(false);
    }
  }

  async function add(e) {
    e.preventDefault();
    setErr("");
    try {
      await api("/products", {
        method: "POST",
        body: {
          nom: form.nom,
          prix: parseFloat(form.prix),
          stock_initial: parseFloat(form.stock_initial),
          seuil: parseFloat(form.seuil),
          categorie: form.categorie.trim(),
        },
      });
      setForm({ nom: "", prix: "", stock_initial: "", seuil: "", categorie: "" });
      load();
    } catch (e) {
      setErr(String(e?.message ?? e));
    }
  }

  async function remove(id) {
    if (!confirm("Supprimer ce produit ?")) return;
    setErr("");
    try {
      await api("/products/" + id, { method: "DELETE" });
      load();
    } catch (e) {
      setErr(String(e?.message ?? e));
    }
  }

  return (
    <>
      <h1 className="page-title">Produits</h1>
      <p className="page-desc">
        Le <strong>prix de vente unitaire</strong> du catalogue sert aux factures et à la caisse. Modifiez-le directement
        dans le tableau (ligne « en édition »).
      </p>
      {err && <div className="error">{err}</div>}
      {loading && <p className="muted">Chargement des produits…</p>}

      <div className="toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Rechercher par nom ou ID…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Recherche produits"
        />
        <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }}>
          Catégorie
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ maxWidth: 220 }}>
            <option value="">Toutes</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="card">
        <h2 className="card__title">Nouveau produit</h2>
        <form onSubmit={add}>
          <div className="grid">
            <div className="form-row">
              <label>Nom</label>
              <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required />
            </div>
            <div className="form-row">
              <label>Catégorie</label>
              <input
                value={form.categorie}
                onChange={(e) => setForm({ ...form, categorie: e.target.value })}
                placeholder="Ex. Antalgique, Dermato…"
              />
            </div>
            <div className="form-row">
              <label>Prix de vente unitaire ({CURRENCY_SYMBOL})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.prix}
                onChange={(e) => setForm({ ...form, prix: e.target.value })}
                required
              />
            </div>
            <div className="form-row">
              <label>Stock initial</label>
              <input
                type="number"
                step="0.01"
                value={form.stock_initial}
                onChange={(e) => setForm({ ...form, stock_initial: e.target.value })}
                required
              />
            </div>
            <div className="form-row">
              <label>Seuil d&apos;alerte</label>
              <input
                type="number"
                step="0.01"
                value={form.seuil}
                onChange={(e) => setForm({ ...form, seuil: e.target.value })}
                required
              />
            </div>
          </div>
          <button type="submit">+ Ajouter produit</button>
        </form>
      </div>

      <div className="card">
        {!loading && rows.length === 0 && !err && (
          <p className="muted">Aucun produit dans le fichier Excel (feuille PRODUITS).</p>
        )}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nom</th>
                <th>Catégorie</th>
                <th>Prix de vente ({CURRENCY_SYMBOL})</th>
                <th>Stock</th>
                <th>Seuil</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, idx) => {
                const isRowEdit = editingId === r.id;
                return (
                  <tr
                    key={r.id != null ? String(r.id) : `row-${idx}`}
                    className={
                      (r.alerte_seuil || Number(r.stock_calcule ?? 0) <= 0 ? "row--danger" : "row--ok") +
                      (isRowEdit ? " row--editing" : "")
                    }
                  >
                    <td>{r.id}</td>
                    <td>{r.nom}</td>
                    <td>
                      {isRowEdit ? (
                        <input
                          type="text"
                          className="products-inline-input"
                          value={editForm.categorie}
                          onChange={(e) => setEditForm({ ...editForm, categorie: e.target.value })}
                          placeholder="Catégorie"
                          aria-label="Catégorie"
                        />
                      ) : (
                        r.categorie || "—"
                      )}
                    </td>
                    <td>
                      {isRowEdit ? (
                        <div className="products-price-edit">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            className="products-inline-input products-inline-input--price"
                            value={editForm.prix}
                            onChange={(e) => setEditForm({ ...editForm, prix: e.target.value })}
                            aria-label="Prix de vente unitaire"
                          />
                          <span className="muted">{CURRENCY_SYMBOL}</span>
                        </div>
                      ) : (
                        formatFc(r.prix ?? 0)
                      )}
                    </td>
                    <td>{Number(r.stock_calcule ?? 0).toFixed(2)}</td>
                    <td>{r.seuil}</td>
                    <td>{statusLabel(r)}</td>
                    <td>
                      <div className="invoice-actions">
                        {isRowEdit ? (
                          <>
                            <button type="button" className="btn-sm" disabled={saving} onClick={saveEdit}>
                              {saving ? "…" : "Enregistrer"}
                            </button>
                            <button type="button" className="btn-sm secondary" disabled={saving} onClick={cancelEdit}>
                              Annuler
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="btn-sm secondary" onClick={() => startEdit(r)}>
                              Modifier prix de vente
                            </button>
                            <button type="button" className="btn-sm danger" onClick={() => remove(r.id)}>
                              Supprimer
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
