import { Navigate, Route, Routes } from "react-router-dom";

import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Discipline from "./pages/Discipline";
import Journal from "./pages/Journal";
import Settings from "./pages/Settings";
import StockDetail from "./pages/StockDetail";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/stock/:code" element={<StockDetail />} />
        <Route path="/discipline" element={<Discipline />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

