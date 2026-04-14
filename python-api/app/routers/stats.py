from datetime import date, datetime, timedelta, timezone

import pandas as pd
from fastapi import APIRouter, Query

from app.excel_repository import repo
from app.schemas import (
    DashboardStats,
    LiveDashboard,
    LiveFeedRow,
    LiveForecastRow,
    LiveHourlyPoint,
    LiveNotification,
    LiveTopProduct,
    LiveTrendHint,
)
from app.services.stock_service import _to_date, ca_sur_ventes, ligne_ca_series, list_products_with_stock, qty_as_int

router = APIRouter(prefix="/stats", tags=["stats"])


def _ventes_hors_pertes(ventes: pd.DataFrame) -> pd.DataFrame:
    """Exclut les mouvements de perte (statut PERTE) des indicateurs « ventes / CA »."""
    if ventes.empty or "Statut" not in ventes.columns:
        return ventes
    return ventes[ventes["Statut"].astype(str) != "PERTE"]


@router.get("/dashboard", response_model=DashboardStats)
def dashboard(jours: int = Query(30, ge=1, le=366)) -> DashboardStats:
    sheets = repo.load_all()
    ventes = _ventes_hors_pertes(sheets["VENTES"])
    fin = date.today()
    debut = fin - timedelta(days=jours)
    ca = ca_sur_ventes(ventes, debut, fin)
    n_ventes = 0
    if not ventes.empty:
        d1 = ventes["Date"].map(_to_date)
        mask = (d1 >= debut) & (d1 <= fin)
        n_ventes = int(mask.sum())

    produits = list_products_with_stock()
    rupture = [p for p in produits if p.stock_calcule <= 0]

    top: list[dict] = []
    if not ventes.empty:
        df = ventes.copy()
        df["_d"] = df["Date"].map(_to_date)
        df = df[(df["_d"] >= debut) & (df["_d"] <= fin)]
        if not df.empty:
            df["ligne_ca"] = ligne_ca_series(df)
            g = df.groupby("ID produit", as_index=False).agg(
                quantite=("Quantité", "sum"),
                ca=("ligne_ca", "sum"),
            )
            for _, r in g.head(10).iterrows():
                top.append(
                    {
                        "id_produit": int(r["ID produit"]),
                        "quantite": int(round(float(r["quantite"]))),
                        "ca": round(float(r["ca"]), 2),
                    }
                )

    return DashboardStats(
        chiffre_affaires_periode=round(ca, 2),
        nombre_ventes_lignes=n_ventes,
        produits_en_rupture=rupture,
        top_produits=top,
    )


def _ts_series(df: pd.DataFrame) -> pd.Series:
    return pd.to_datetime(df["Date"], errors="coerce")


@router.get("/live", response_model=LiveDashboard)
def live_dashboard() -> LiveDashboard:
    """Agrégats pour dashboard temps réel (polling côté client, 5–10 s)."""
    sheets = repo.load_all()
    ventes = _ventes_hors_pertes(sheets["VENTES"])
    produits = list_products_with_stock()
    noms = {p.id: p.nom for p in produits}

    now = datetime.now(timezone.utc).astimezone()
    today = now.date()
    fin7 = today
    deb7 = today - timedelta(days=6)
    # Fenêtre « semaine précédente » (7 jours) pour comparaison des tendances
    fin_prev = today - timedelta(days=7)
    deb_prev = today - timedelta(days=13)
    fin30 = today
    deb30 = today - timedelta(days=29)

    ca_jour = 0.0
    ca_7 = 0.0
    heures_mode = "heure"
    transactions_jour = 0
    ventes_par_heure: list[LiveHourlyPoint] = []
    recent_feed: list[LiveFeedRow] = []
    top_jour: LiveTopProduct | None = None
    top_7j: LiveTopProduct | None = None
    tendance_hausse: LiveTrendHint | None = None
    tendance_baisse: LiveTrendHint | None = None
    previsions: list[LiveForecastRow] = []
    notifications: list[LiveNotification] = []

    crit = faible = ok = 0
    for p in produits:
        sc = float(p.stock_calcule)
        seuil = float(p.seuil)
        if sc <= 0:
            crit += 1
        elif sc <= seuil:
            faible += 1
        else:
            ok += 1

    if not ventes.empty:
        df = ventes.copy()
        df["_d"] = df["Date"].map(_to_date)
        df["_ts"] = _ts_series(df)
        df["ligne_ca"] = ligne_ca_series(df)

        m_jour = df["_d"] == today
        vj = df[m_jour]
        if not vj.empty:
            ca_jour = float(vj["ligne_ca"].sum())
            transactions_jour = int(len(vj))
            g = (
                vj.groupby("ID produit", as_index=False)
                .agg(ca=("ligne_ca", "sum"), q=("Quantité", "sum"))
                .sort_values("ca", ascending=False)
            )
            if not g.empty:
                r0 = g.iloc[0]
                pid = int(r0["ID produit"])
                top_jour = LiveTopProduct(
                    id_produit=pid,
                    nom=noms.get(pid, f"#{pid}"),
                    ca=round(float(r0["ca"]), 2),
                    quantite=int(round(float(r0["q"]))),
                )

            vjh = vj.copy()
            hrs = vjh["_ts"].dt.hour
            mins = vjh["_ts"].dt.minute
            mask_mid = (hrs == 0) & (mins == 0) & (vjh["_ts"].dt.second == 0)
            if bool(mask_mid.all()) and len(vjh) > 0:
                business = list(range(8, 20))
                for i, idx in enumerate(vjh.index):
                    vjh.loc[idx, "_ts"] = vjh.loc[idx, "_ts"].normalize() + pd.Timedelta(
                        hours=business[i % len(business)]
                    )
                heures_mode = "reparti"
            else:
                heures_mode = "heure"
            vjh["_h"] = pd.to_datetime(vjh["_ts"]).dt.hour
            gh = vjh.groupby("_h", as_index=False).agg(ca=("ligne_ca", "sum"), n=("ID produit", "count"))
            hourly_map = {int(r["_h"]): (float(r["ca"]), int(r["n"])) for _, r in gh.iterrows()}
            ventes_par_heure = [
                LiveHourlyPoint(
                    hour=h,
                    ca=round(hourly_map.get(h, (0.0, 0))[0], 2),
                    ventes=hourly_map.get(h, (0.0, 0))[1],
                )
                for h in range(24)
            ]
        else:
            heures_mode = "heure"
            ventes_par_heure = [LiveHourlyPoint(hour=h, ca=0.0, ventes=0) for h in range(24)]

        d7 = (df["_d"] >= deb7) & (df["_d"] <= fin7)
        if d7.any():
            ca_7 = float(df.loc[d7, "ligne_ca"].sum())
            g7 = (
                df.loc[d7]
                .groupby("ID produit", as_index=False)
                .agg(ca=("ligne_ca", "sum"), q=("Quantité", "sum"))
                .sort_values("ca", ascending=False)
            )
            if not g7.empty:
                r7 = g7.iloc[0]
                pid7 = int(r7["ID produit"])
                top_7j = LiveTopProduct(
                    id_produit=pid7,
                    nom=noms.get(pid7, f"#{pid7}"),
                    ca=round(float(r7["ca"]), 2),
                    quantite=int(round(float(r7["q"]))),
                )

        d_cur = (df["_d"] >= deb7) & (df["_d"] <= fin7)
        d_prev = (df["_d"] >= deb_prev) & (df["_d"] <= fin_prev)
        deltas: list[tuple[int, str, float]] = []
        if d_cur.any() and d_prev.any():
            a = df.loc[d_cur].groupby("ID produit")["Quantité"].sum()
            b = df.loc[d_prev].groupby("ID produit")["Quantité"].sum()
            for pid in set(a.index) | set(b.index):
                qa = float(a.get(pid, 0.0))
                qb = float(b.get(pid, 0.0))
                if qa + qb < 1e-6:
                    continue
                prev = qb if qb > 1e-6 else 0.1
                cur = qa
                delta = ((cur - qb) / prev) * 100.0
                deltas.append((int(pid), noms.get(int(pid), f"#{int(pid)}"), float(delta)))
            if deltas:
                deltas.sort(key=lambda x: x[2], reverse=True)
                hi = deltas[0]
                tendance_hausse = LiveTrendHint(id_produit=hi[0], nom=hi[1], delta_pct=hi[2])
                deltas.sort(key=lambda x: x[2])
                lo = deltas[0]
                tendance_baisse = LiveTrendHint(id_produit=lo[0], nom=lo[1], delta_pct=lo[2])

        d30 = (df["_d"] >= deb30) & (df["_d"] <= fin30)
        qty_30 = (
            df.loc[d30].groupby("ID produit")["Quantité"].sum()
            if d30.any()
            else pd.Series(dtype=float)
        )
        for p in produits:
            pid = p.id
            qd = float(qty_30[pid]) if not qty_30.empty and pid in qty_30.index else 0.0
            avg_d = qd / 30.0
            sc = float(p.stock_calcule)
            if sc <= 0:
                continue
            if avg_d > 1e-6:
                jr = sc / avg_d
            else:
                jr = None
            if jr is not None and jr <= 21:
                previsions.append(
                    LiveForecastRow(id_produit=pid, nom=p.nom, stock=sc, jours_restants=round(jr, 1))
                )
        previsions.sort(key=lambda x: (x.jours_restants is None, x.jours_restants or 999))
        previsions = previsions[:8]

        feed_df = df.sort_values("_ts", ascending=False, kind="mergesort").head(35)
        for _, row in feed_df.iterrows():
            ts = row["_ts"]
            if pd.isna(ts):
                ts = pd.Timestamp(datetime.combine(_to_date(row["Date"]), datetime.min.time()))
            at_iso = ts.isoformat()
            pid = int(row["ID produit"])
            q = qty_as_int(row["Quantité"])
            pu = float(row["Prix"])
            recent_feed.append(
                LiveFeedRow(
                    at=at_iso,
                    id_produit=pid,
                    produit_nom=noms.get(pid, f"#{pid}"),
                    quantite=q,
                    total=round(q * pu, 2),
                )
            )
    else:
        heures_mode = "heure"
        ventes_par_heure = [LiveHourlyPoint(hour=h, ca=0.0, ventes=0) for h in range(24)]

    panier = (ca_jour / transactions_jour) if transactions_jour else 0.0

    rupt = [p for p in produits if p.stock_calcule <= 0]
    for p in rupt[:5]:
        notifications.append(
            LiveNotification(type="rupture", message=f"Rupture : {p.nom} (stock {p.stock_calcule:.0f})")
        )
    if top_jour:
        notifications.append(
            LiveNotification(
                type="vente",
                message=f"Top du jour : {top_jour.nom} ({top_jour.ca:.2f} FC)",
            )
        )
    notifications = notifications[:8]

    return LiveDashboard(
        server_time=now.isoformat(),
        ca_jour=round(ca_jour, 2),
        transactions_jour=transactions_jour,
        panier_moyen_jour=round(panier, 2),
        ca_7_jours=round(ca_7, 2),
        stock_critique=crit,
        stock_faible=faible,
        stock_ok=ok,
        top_produit_jour=top_jour,
        top_produit_7j=top_7j,
        ventes_par_heure=ventes_par_heure,
        heures_mode=heures_mode if not ventes.empty else "heure",
        recent_feed=recent_feed,
        notifications=notifications,
        tendance_hausse=tendance_hausse,
        tendance_baisse=tendance_baisse,
        previsions_rupture=previsions,
    )
