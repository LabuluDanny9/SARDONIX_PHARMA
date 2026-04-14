export default function About() {
  return (
    <>
      <h1 className="page-title">À propos</h1>
      <p className="page-desc">SARDONIX PHARMA — logiciel de gestion d’officine (stock, ventes, facturation, tableaux de bord).</p>

      <div className="card">
        <h2 className="card__title">Logiciel</h2>
        <p>
          Application locale couplant une base <strong>Excel</strong>, une API <strong>Python (FastAPI)</strong> et une
          interface <strong>web réactive</strong> pour le suivi quotidien de la pharmacie : produits, achats, ventes,
          factures, pertes et indicateurs en temps réel.
        </p>
        <p className="muted" style={{ marginBottom: 0 }}>
          Usage prévu en environnement contrôlé (officine / réseau local). Les modules d’orientation santé sont
          informatifs et ne se substituent pas à un avis médical.
        </p>
      </div>

      <div className="card about-credits">
        <h2 className="card__title">Crédits</h2>
        <div className="about-credits__block">
          <p className="about-credits__name">Danny LABULU</p>
          <p className="about-credits__role">
            Concepteur, designer, ingénieur responsable (IR) et réalisateur du logiciel
          </p>
          <p className="about-credits__degree">
            Ingénieur en génie informatique — intelligence artificielle
          </p>
        </div>
      </div>
    </>
  );
}
