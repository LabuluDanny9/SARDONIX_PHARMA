import { useEffect, useMemo, useState } from "react";
import { api, getApiOrigin } from "../api.js";
import { formatFc } from "../currency.js";

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function Invoices() {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [showSuggest, setShowSuggest] = useState(false);
  const [form, setForm] = useState({
    client: "",
    id_produit: "",
    productName: "",
    quantite: "1",
    date: new Date().toISOString().slice(0, 10),
    time: nowTimeStr(),
  });

  function pdfUrl(numero) {
    return `${getApiOrigin()}/api/v1/invoices/${numero}/pdf`;
  }

  function openPdf(numero) {
    window.open(pdfUrl(numero), "_blank", "noopener,noreferrer");
  }

  function printPdf(numero) {
    openPdf(numero);
  }

  const numerosFactures = useMemo(() => {
    const s = new Set();
    for (const r of rows) {
      if (r.numero_facture != null) s.add(r.numero_facture);
    }
    return [...s].sort((a, b) => a - b);
  }, [rows]);

  const suggestions = useMemo(() => {
    const q = form.productName.trim().toLowerCase();
    if (!q) return products.slice(0, 10);
    return products.filter((p) => p.nom.toLowerCase().includes(q)).slice(0, 12);
  }, [products, form.productName]);

  const selectedProduct = useMemo(() => {
    if (!form.id_produit) return null;
    return products.find((p) => String(p.id) === String(form.id_produit)) ?? null;
  }, [form.id_produit, products]);

  const qtyNum = parseInt(form.quantite, 10);
  const qtyOk = Number.isFinite(qtyNum) && qtyNum >= 1;
  const pu = selectedProduct ? Number(selectedProduct.prix ?? 0) : 0;
  const ligneTotal = selectedProduct && qtyOk ? Math.round(qtyNum * pu * 100) / 100 : 0;

  function pickProduct(p) {
    setForm((f) => ({
      ...f,
      id_produit: String(p.id),
      productName: p.nom,
    }));
    setShowSuggest(false);
  }

  function resolveProductId() {
    const q = form.productName.trim().toLowerCase();
    if (!q) return null;
    const exact = products.find((p) => p.nom.toLowerCase() === q);
    if (exact) return exact.id;
    const hits = products.filter((p) => p.nom.toLowerCase().includes(q));
    if (hits.length === 1) return hits[0].id;
    return null;
  }

  async function load() {
    try {
      const [p, inv] = await Promise.all([api("/products"), api("/invoices")]);
      setProducts(Array.isArray(p) ? p : []);
      setRows(Array.isArray(inv) ? inv : []);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function deleteFacture(numero) {
    if (!confirm(`Supprimer toutes les lignes de la facture n° ${numero} (et le PDF associé) ?`)) return;
    setErr("");
    setMsg("");
    try {
      await api(`/invoices/facture/${numero}`, { method: "DELETE" });
      setMsg(`Facture n° ${numero} supprimée.`);
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function resetAllInvoices() {
    if (!confirm("Supprimer TOUTES les factures du facturier et les PDF exportés ? Opération irréversible.")) return;
    if (!confirm("Confirmer la réinitialisation complète du facturier ?")) return;
    setErr("");
    setMsg("");
    try {
      await api("/invoices/reset", { method: "POST" });
      setMsg("Facturier réinitialisé.");
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!products.length) return;
    setForm((f) => {
      if (f.productName.trim()) return f;
      const first = products[0];
      return { ...f, id_produit: String(first.id), productName: first.nom };
    });
  }, [products]);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    let pid = form.id_produit ? parseInt(form.id_produit, 10) : NaN;
    if (!Number.isFinite(pid)) {
      const rid = resolveProductId();
      if (rid == null) {
        setErr("Sélectionnez un produit dans la liste ou saisissez le nom exact d’un produit du catalogue.");
        return;
      }
      pid = rid;
    }
    const qInv = parseInt(form.quantite, 10);
    if (!Number.isFinite(qInv) || qInv < 1) {
      setErr("Indiquez une quantité entière (au moins 1).");
      return;
    }
    try {
      const res = await api("/invoices", {
        method: "POST",
        body: {
          client: form.client,
          id_produit: pid,
          quantite: qInv,
          facture_date: form.date,
          facture_time: form.time,
        },
      });
      setMsg(`Facture ${res.numero_facture} créée — PDF généré.`);
      setForm((f) => ({
        ...f,
        time: nowTimeStr(),
      }));
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  return (
    <>
      <h1 className="page-title">Facturier</h1>
      <p className="page-desc">
        Saisissez le nom du produit (suggestions pendant la frappe), le total se met à jour. Date et heure figurent sur le
        PDF.
      </p>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success-banner">{msg}</div>}

      <div className="card">
        <h2 className="card__title">Nouvelle facture</h2>
        <form onSubmit={submit}>
          <div className="grid">
            <div className="form-row">
              <label>Infos client</label>
              <input value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} required />
            </div>
            <div className="form-row invoice-product-wrap">
              <label>Produit (nom — saisie directe)</label>
              <input
                type="text"
                autoComplete="off"
                value={form.productName}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm((f) => ({ ...f, productName: v, id_produit: "" }));
                }}
                onFocus={() => setShowSuggest(true)}
                onBlur={() => setTimeout(() => setShowSuggest(false), 180)}
                placeholder="Ex. paracétamol…"
                required
              />
              {showSuggest && suggestions.length > 0 && (
                <ul className="invoice-suggest" role="listbox">
                  {suggestions.map((p) => (
                    <li key={p.id}>
                      <button type="button" onMouseDown={() => pickProduct(p)}>
                        {p.nom} — <span className="muted">{formatFc(p.prix ?? 0)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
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
              <label>Date facture</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Heure facture</label>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
              />
            </div>
          </div>

          <div className="invoice-live-total">
            <span>
              Prix unitaire catalogue (FC) :{" "}
              <strong>{selectedProduct ? formatFc(pu) : "—"}</strong>
            </span>
            <span>
              Total ligne : <strong>{selectedProduct && qtyOk ? formatFc(ligneTotal) : "—"}</strong>
            </span>
          </div>

          <button type="submit">Créer la facture</button>
        </form>
      </div>

      <div className="card">
        <h2 className="card__title">Factures enregistrées</h2>
        <div className="btn-toolbar" style={{ marginBottom: "1rem" }}>
          <button type="button" className="danger" onClick={resetAllInvoices}>
            Réinitialiser tout le facturier
          </button>
        </div>
        {numerosFactures.length > 0 && (
          <p className="muted" style={{ marginBottom: "0.75rem" }}>
            Supprimer par numéro (toutes les lignes de ce numéro) :
          </p>
        )}
        <div className="btn-toolbar" style={{ marginBottom: "1rem", flexWrap: "wrap" }}>
          {numerosFactures.map((n) => (
            <button key={n} type="button" className="btn-sm danger" onClick={() => deleteFacture(n)}>
              Supprimer n° {n}
            </button>
          ))}
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>N° facture</th>
                <th>Client</th>
                <th>Produit</th>
                <th>Qté</th>
                <th>Total</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>
                    <strong>{r.numero_facture}</strong>
                  </td>
                  <td>{r.client}</td>
                  <td>{r.produit_nom}</td>
                  <td>{r.quantite}</td>
                  <td>{formatFc(r.total ?? 0)}</td>
                  <td>
                    <div className="invoice-actions">
                      <button type="button" className="btn-sm secondary" onClick={() => printPdf(r.numero_facture)}>
                        🖨️ Imprimer
                      </button>
                      <button type="button" className="btn-sm" onClick={() => openPdf(r.numero_facture)}>
                        📄 PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
