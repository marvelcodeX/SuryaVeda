import React, { useState, useCallback } from "react";
import { Routes, Route } from "react-router-dom";
import "./App.css";

import { AppContext } from "./context/AppContext";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { Navbar, AnimatedBackground, Toast } from "./components";

import Home           from "./pages/Home.jsx";
import Electricity    from "./pages/Electricity.jsx";
import Solar          from "./pages/Solar.jsx";
import Insights       from "./pages/Insights.jsx";
import Login          from "./pages/Login.jsx";
import Signup         from "./pages/Signup.jsx";
import Dashboard      from "./pages/Dashboard.jsx";
import RoiCalculator  from "./pages/RoiCalculator.jsx";

// Re-export for backward compatibility
export { AppContext, useAppContext, useToast } from "./context/AppContext";
export { default as SolarPanelSvg } from "./components/common/SolarPanelSvg.jsx";
export { default as InputField } from "./components/common/InputField.jsx";
export { default as ResultCard } from "./components/common/ResultCard.jsx";

let toastIdCounter = 0;

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [solarResults, setSolarResults] = useState({
    solarGeneration: "--",
    systemSize:      "--",
    costPerKw:       "--",
    totalSystemCost: "--",
    annualSavings:   "--",
    paybackPeriod:   "--",
    carbonReduction: "--",
    treesEquivalent: "--",
    insight:         "",
  });

  const [tariffRate, setTariffRate] = useState("");
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "error") => {
    const id = ++toastIdCounter;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ThemeProvider>
      <AppContext.Provider value={{ solarResults, setSolarResults, tariffRate, setTariffRate, addToast }}>
        <AuthProvider>
          <div className="surya-root">
            <AnimatedBackground />
            <Navbar />
            <main className="page-content">
              <Routes>
                <Route path="/"              element={<Home />} />
                <Route path="/electricity"   element={<Electricity />} />
                <Route path="/solar"         element={<Solar />} />
                <Route path="/insights"      element={<Insights />} />
                <Route path="/login"         element={<Login />} />
                <Route path="/signup"        element={<Signup />} />
                <Route path="/dashboard"     element={<Dashboard />} />
                <Route path="/roi-calculator" element={<RoiCalculator />} />
              </Routes>
            </main>
            <Toast toasts={toasts} removeToast={removeToast} />
          </div>
        </AuthProvider>
      </AppContext.Provider>
    </ThemeProvider>
  );
}
