import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { CURRENCY_SYMBOL, formatFc } from "../currency.js";

const today = () => new Date().toISOString().slice(0, 10);

export default function Sales() {
  const [products, setProducts] = useState([]);
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const [pending, setPending] = useState(false);

  const [pick, setPick] = useState({
    id_produit: "",
    quantite: "1",
    prix_unitaire: "",
  });

  const [cart, setCart] = useState([]);

  async function load() {
    try {
      const [p, s] = await Promise.all([api("/products"), api("/sales")]);
      setProducts(p);
      setRows(s);
      if (!pick.id_produit && p.length) {
        const first = p[0];
        setPick((f) => ({
          ...f,
          id_produit: String(first.id),
          prix_unitaire: String(Number(first.prix ?? 0).toFixed(2)),
        }));
      }
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const selectedProduct = useMemo(() => {
    const id = parseInt(pick.id_produit, 10);
    return products.find((x) => x.id === id);
  }, [products, pick.id_produit]);

  function addLine(e) {
    e.preventDefault();
    setErr("");
    const id = parseInt(pick.id_produit, 10);
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const q = parseInt(pick.quantite, 10);
    const pu = parseFloat(pick.prix_unitaire);
    if (!Number.isFinite(q) || q < 1 || !Number.isFinite(pu) || !(pu >= 0)) {
      setErr("Quantité entière ≥ 1 et prix valides requis.");
      return;
    }
    const stock = Number(p.stock_calcule ?? 0);
    const inCart = cart.filter((l) => l.id_produit === id).reduce((s, l) => s + l.quantite, 0);
    if (q + inCart > stock) {
      setErr(`Stock insuffisant (disponible ${stock.toFixed(2)}, déjà ${inCart} au panier).`);
      return;
    }
    setCart((c) => [
      ...c,
      {
        key: `${id}-${Date.now()}`,
        id_produit: id,
        nom: p.nom,
        quantite: q,
        prix_unitaire: pu,
      },
    ]);
    setPick((f) => ({ ...f, quantite: "1" }));
  }

  const total = useMemo(
    () => cart.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0),
    [cart]
  );

  function removeLine(key) {
    setCart((c) => c.filter((l) => l.key !== key));
  }

  async function validateSale(e) {
    e.preventDefault();
    if (cart.length === 0) return;
    setErr("");
    setPending(true);
    const d = today();
    try {
      for (const line of cart) {
        await api("/sales", {
          method: "POST",
          body: {
            date: d,
            id_produit: line.id_produit,
            quantite: line.quantite,
            prix_unitaire: line.prix_unitaire,
          },
        });
      }
      setCart([]);
      await load();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1 className="page-title">Ventes (caisse)</h1>
      <p className="page-desc">Sélectionnez un produit, ajoutez au panier, puis validez. Le stock est vérifié.</p>
      {err && <div className="error">{err}</div>}

      <div className="pos">
        <div className="pos-panel">
          <h2 className="card__title">Ligne de vente</h2>
          <form onSubmit={addLine}>
            <div className="form-row">
              <label>Produit</label>
              <select
                value={pick.id_produit}
                onChange={(e) => {
                  const id = e.target.value;
                  const p = products.find((x) => String(x.id) === id);
                  setPick({
                    id_produit: id,
                    quantite: pick.quantite,
                    prix_unitaire: p ? String(Number(p.prix ?? 0).toFixed(2)) : "",
                  });
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} — stock {Number(p.stock_calcule ?? 0).toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
            {selectedProduct && (
              <p className="muted">
                Stock disponible : <strong>{Number(selectedProduct.stock_calcule ?? 0).toFixed(2)}</strong>
              </p>
            )}
            <div className="form-row">
              <label>Quantité</label>
              <input
                type="number"
                step="1"
                min="1"
                inputMode="numeric"
                value={pick.quantite}
                onChange={(e) => setPick({ ...pick, quantite: e.target.value })}
                required
              />
            </div>
            <div className="form-row">
              <label>Prix unitaire ({CURRENCY_SYMBOL})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={pick.prix_unitaire}
                onChange={(e) => setPick({ ...pick, prix_unitaire: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn secondary">
              + Ajouter au panier
            </button>
          </form>
        </div>

        <div className="pos-panel pos-panel--cart">
          <h2 className="card__title">Panier</h2>
          {cart.length === 0 ? (
            <p className="muted">Panier vide.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Qté</th>
                    <th>P.U. ({CURRENCY_SYMBOL})</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((l) => (
                    <tr key={l.key}>
                      <td>{l.nom}</td>
                      <td>{l.quantite}</td>
                      <td>{formatFc(l.prix_unitaire)}</td>
                      <td>
                        <button type="button" className="btn-sm danger" onClick={() => removeLine(l.key)}>
                          Retirer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="pos-cart__total">Total : {formatFc(total)}</div>
          <button type="button" className="btn" disabled={cart.length === 0 || pending} onClick={validateSale}>
            {pending ? "Validation…" : "Valider la vente"}
          </button>
        </div>
      </div>

      <div className="card">
        <h2 className="card__title">Historique des ventes</h2>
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
