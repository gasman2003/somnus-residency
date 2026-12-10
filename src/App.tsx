import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/Dashboard';
import { CasesPage } from './pages/Cases';
import { CaseEditorPage } from './pages/CaseEditor';
import { ProceduresPage } from './pages/Procedures';
import { PortfolioPage } from './pages/Portfolio';
import { SettingsPage } from './pages/Settings';
import { ensureSettings } from './db/database';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  useEffect(() => {
    // Ensure the settings singleton exists on first run.
    void ensureSettings();
  }, []);

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/cases" element={<CasesPage />} />
          <Route path="/cases/new" element={<CaseEditorPage />} />
          <Route path="/cases/:id" element={<CaseEditorPage />} />
          <Route path="/procedures" element={<ProceduresPage />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}
