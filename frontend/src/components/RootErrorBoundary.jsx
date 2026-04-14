import React from "react";

export default class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }

  static getDerivedStateFromError(err) {
    return { err };
  }

  render() {
    if (this.state.err) {
      return (
        <div style={{ padding: "1.5rem", fontFamily: "system-ui, sans-serif", maxWidth: 640 }}>
          <h1 style={{ color: "#c62828", fontSize: "1.1rem" }}>Erreur d’affichage</h1>
          <pre
            style={{
              background: "#ffebee",
              padding: "1rem",
              overflow: "auto",
              fontSize: "0.85rem",
              borderRadius: 8,
            }}
          >
            {String(this.state.err?.message ?? this.state.err)}
          </pre>
          <p style={{ color: "#616161", fontSize: "0.9rem" }}>
            Rechargez la page. Si le problème continue, ouvrez la console du navigateur (F12) et vérifiez que l’API est
            démarrée (<code>python run_api.py</code>).
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
