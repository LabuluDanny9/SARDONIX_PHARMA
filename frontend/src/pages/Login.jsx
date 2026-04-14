import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, isLoggedIn, setToken } from "../api.js";

export default function Login() {
  const nav = useNavigate();
  if (isLoggedIn()) return <Navigate to="/" replace />;
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const data = await api("/auth/login", {
        method: "POST",
        body: { username, password },
      });
      setToken(data.access_token);
      nav("/", { replace: true });
    } catch (err) {
      setError(err.message || "Échec de connexion");
    }
  }

  return (
    <div className="login-wrap card">
      <h2>Connexion</h2>
      <form onSubmit={submit}>
        <div className="form-row">
          <label>Utilisateur</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </div>
        <div className="form-row">
          <label>Mot de passe</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        {error && <div className="error">{error}</div>}
        <button type="submit">Se connecter</button>
      </form>
    </div>
  );
}
