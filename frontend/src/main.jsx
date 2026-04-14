import "./ensureCss.js";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import RootErrorBoundary from "./components/RootErrorBoundary.jsx";
import "./index.css";

/* Ancien jeton de connexion : peut provoquer des 401 si encore envoyé. */
try {
  localStorage.removeItem("token");
} catch {
  /* ignore */
}

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Élément #root introuvable dans index.html");
}

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </RootErrorBoundary>
  </React.StrictMode>
);
