import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell.jsx";
import About from "./pages/About.jsx";
import Conseils from "./pages/Conseils.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Invoices from "./pages/Invoices.jsx";
import Losses from "./pages/Losses.jsx";
import Products from "./pages/Products.jsx";
import Purchases from "./pages/Purchases.jsx";
import Sales from "./pages/Sales.jsx";
import Settings from "./pages/Settings.jsx";
import Stock from "./pages/Stock.jsx";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/" element={<Dashboard />} />
        <Route path="/products" element={<Products />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/purchases" element={<Purchases />} />
        <Route path="/sales" element={<Sales />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/losses" element={<Losses />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/conseils" element={<Conseils />} />
        <Route path="/apropos" element={<About />} />
      </Routes>
    </AppShell>
  );
}
