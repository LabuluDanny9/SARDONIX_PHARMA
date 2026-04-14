from __future__ import annotations

from datetime import date, datetime
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.config import settings
from app.routers.app_settings import get_pharmacy_pdf_context


def build_invoice_pdf(
    numero: int,
    client: str,
    lignes: list[tuple[str, float, float, float]],
    out_path: Path,
    *,
    facture_datetime: datetime | None = None,
) -> Path:
    """lignes: (nom_produit, quantité, prix_unitaire, total_ligne)"""
    settings.pdf_export_dir.mkdir(parents=True, exist_ok=True)
    out_path = Path(out_path)
    dt = facture_datetime or datetime.combine(date.today(), datetime.now().time().replace(second=0, microsecond=0))
    date_str = dt.strftime("%d/%m/%Y à %H:%M")

    ctx = get_pharmacy_pdf_context()
    c = canvas.Canvas(str(out_path), pagesize=A4)
    w, h = A4
    y = h - 45
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, y, ctx["name"][:60])
    y -= 20
    for line in ctx.get("address_lines") or []:
        c.setFont("Helvetica", 9)
        c.drawString(50, y, line[:85])
        y -= 12
    y -= 4
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, y, f"Facture n° {numero}")
    y -= 24
    c.setFont("Helvetica", 10)
    c.drawString(50, y, f"Date et heure : {date_str}")
    y -= 18
    c.drawString(50, y, f"Client : {client}")
    y -= 30
    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, y, "Produit")
    c.drawString(280, y, "Qté")
    c.drawString(340, y, "P.U.")
    c.drawString(420, y, "Total")
    y -= 16
    c.setFont("Helvetica", 10)
    total_general = 0.0
    for nom, qte, pu, tot in lignes:
        if y < 80:
            c.showPage()
            y = h - 50
            c.setFont("Helvetica", 10)
        c.drawString(50, y, nom[:40])
        c.drawRightString(320, y, f"{int(round(qte))}")
        c.drawRightString(400, y, f"{pu:.2f} FC")
        c.drawRightString(530, y, f"{tot:.2f} FC")
        total_general += tot
        y -= 14
    total_general = round(total_general, 2)
    y -= 10
    c.line(50, y, 530, y)
    y -= 18
    c.setFont("Helvetica-Bold", 11)
    c.drawRightString(530, y, f"Total TTC : {total_general:.2f} FC")
    c.save()
    return out_path
