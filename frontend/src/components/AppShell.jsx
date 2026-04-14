import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import PharmacyLogo from "./PharmacyLogo.jsx";
import { PHARMACY_NAME } from "../branding.js";
import { api } from "../api.js";

const nav = [
  { to: "/", end: true, label: "Dashboard", icon: "▣" },
  { to: "/products", label: "Produits", icon: "◫" },
  { to: "/stock", label: "Stock", icon: "▤" },
  { to: "/purchases", label: "Achats", icon: "↓" },
  { to: "/sales", label: "Ventes", icon: "◇" },
  { to: "/invoices", label: "Facturier", icon: "▥" },
  { to: "/losses", label: "Pertes", icon: "△" },
  { to: "/conseils", label: "Conseils", icon: "⚕" },
  { to: "/settings", label: "Paramètres", icon: "⚙" },
  { to: "/apropos", label: "À propos", icon: "ℹ" },
];

function pharmacistInitials(p) {
  if (!p) return "Ph";
  const a = (p.prenom || "").trim().charAt(0);
  const b = (p.nom || "").trim().charAt(0);
  if (a && b) return (a + b).toUpperCase();
  const nom = (p.nom || "").trim();
  if (nom.length >= 2) return nom.slice(0, 2).toUpperCase();
  if (nom.length === 1) {
    const pc = (p.prenom || "").trim().charAt(0);
    return pc ? (nom + pc).toUpperCase() : nom.toUpperCase() + "·";
  }
  const pr = (p.prenom || "").trim();
  if (pr.length >= 2) return pr.slice(0, 2).toUpperCase();
  if (pr.length === 1) return pr.toUpperCase() + "·";
  return "Ph";
}

function displayPharmacistName(p) {
  if (!p) return "Profil pharmacien";
  const n = [p.prenom, p.nom].filter(Boolean).join(" ").trim();
  return n || "Profil pharmacien";
}

export default function AppShell({ children }) {
  const location = useLocation();
  const [ph, setPh] = useState(null);
  const [offName, setOffName] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api("/settings/pharmacist").catch(() => null),
      api("/settings/pharmacy").catch(() => null),
    ]).then(([phData, off]) => {
      if (cancelled) return;
      setPh(phData);
      setOffName(off?.nom_officine?.trim() || "");
    });
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  const titre = ph?.titre?.trim() || "Pharmacien";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <PharmacyLogo size={44} />
          <div>
            <div className="app-header__title">{offName || PHARMACY_NAME}</div>
            <div className="app-header__subtitle">Gestion de pharmacie</div>
          </div>
        </div>
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `app-header__profile app-header__profile--link${isActive ? " app-header__profile--active" : ""}`
          }
          title="Ouvrir le profil pharmacien (Paramètres)"
          aria-label="Profil pharmacien — modifier dans Paramètres"
        >
          <span className="app-header__avatar" aria-hidden>
            {pharmacistInitials(ph)}
          </span>
          <div className="app-header__identity">
            <span className="app-header__user">{displayPharmacistName(ph)}</span>
            <span className="app-header__role">{titre}</span>
          </div>
        </NavLink>
      </header>

      <div className="app-body">
        <aside className="app-sidebar">
          <nav className="app-sidebar__nav" aria-label="Navigation principale">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sidebar-link ${isActive ? "sidebar-link--active" : ""}`}
              >
                <span className="sidebar-link__icon" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="app-main">{children}</main>
      </div>
    </div>
  );
}
