import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Settings() {
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [ph, setPh] = useState(null);
  const [off, setOff] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setErr("");
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api("/settings/pharmacist"), api("/settings/pharmacy")]);
      setPh(a);
      setOff(b);
    } catch (e) {
      setErr(String(e?.message ?? e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function savePharmacist(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api("/settings/pharmacist", { method: "PUT", body: ph });
      setMsg("Profil pharmacien enregistré.");
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  async function savePharmacy(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api("/settings/pharmacy", { method: "PUT", body: off });
      setMsg("Profil de la pharmacie enregistré.");
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  if (loading || !ph || !off) {
    return <p className="muted">Chargement des paramètres…</p>;
  }

  return (
    <>
      <h1 className="page-title">Paramètres</h1>
      <p className="page-desc">Profil du pharmacien et informations légales / pratiques de l’officine.</p>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success-banner">{msg}</div>}

      <div className="card">
        <h2 className="card__title">Profil pharmacien</h2>
        <form onSubmit={savePharmacist}>
          <div className="grid">
            <div className="form-row">
              <label>Prénom</label>
              <input value={ph.prenom} onChange={(e) => setPh({ ...ph, prenom: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Nom</label>
              <input value={ph.nom} onChange={(e) => setPh({ ...ph, nom: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Titre / fonction</label>
              <input value={ph.titre} onChange={(e) => setPh({ ...ph, titre: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Téléphone</label>
              <input value={ph.telephone} onChange={(e) => setPh({ ...ph, telephone: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Email</label>
              <input type="email" value={ph.email} onChange={(e) => setPh({ ...ph, email: e.target.value })} />
            </div>
            <div className="form-row" style={{ gridColumn: "1 / -1" }}>
              <label>Notes internes</label>
              <textarea
                rows={3}
                value={ph.notes}
                onChange={(e) => setPh({ ...ph, notes: e.target.value })}
                style={{ maxWidth: "100%" }}
              />
            </div>
          </div>
          <button type="submit">Enregistrer le profil pharmacien</button>
        </form>
      </div>

      <div className="card">
        <h2 className="card__title">Pharmacie (document, autorisation, adresse)</h2>
        <form onSubmit={savePharmacy}>
          <div className="grid">
            <div className="form-row">
              <label>Nom de l’officine</label>
              <input value={off.nom_officine} onChange={(e) => setOff({ ...off, nom_officine: e.target.value })} />
            </div>
            <div className="form-row">
              <label>N° d’autorisation / licence</label>
              <input
                value={off.numero_autorisation}
                onChange={(e) => setOff({ ...off, numero_autorisation: e.target.value })}
              />
            </div>
            <div className="form-row" style={{ gridColumn: "1 / -1" }}>
              <label>Adresse</label>
              <input value={off.adresse} onChange={(e) => setOff({ ...off, adresse: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Code postal</label>
              <input value={off.code_postal} onChange={(e) => setOff({ ...off, code_postal: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Ville</label>
              <input value={off.ville} onChange={(e) => setOff({ ...off, ville: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Téléphone officine</label>
              <input value={off.telephone} onChange={(e) => setOff({ ...off, telephone: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Email</label>
              <input type="email" value={off.email} onChange={(e) => setOff({ ...off, email: e.target.value })} />
            </div>
            <div className="form-row" style={{ gridColumn: "1 / -1" }}>
              <label>Références documents (dossiers, attestations, etc.)</label>
              <textarea
                rows={3}
                value={off.documents_references}
                onChange={(e) => setOff({ ...off, documents_references: e.target.value })}
                placeholder="Ex. attestation ARP, contrat groupement, chemins de fichiers…"
                style={{ maxWidth: "100%" }}
              />
            </div>
            <div className="form-row" style={{ gridColumn: "1 / -1" }}>
              <label>Horaires (texte libre)</label>
              <textarea
                rows={2}
                value={off.horaires}
                onChange={(e) => setOff({ ...off, horaires: e.target.value })}
                style={{ maxWidth: "100%" }}
              />
            </div>
          </div>
          <button type="submit">Enregistrer la pharmacie</button>
        </form>
      </div>
    </>
  );
}
