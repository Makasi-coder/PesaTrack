import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { DataProvider, useData } from './store/DataContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Expenses from './pages/Expenses';
import Assets from './pages/Assets';
import Goals from './pages/Goals';
import Investments from './pages/Investments';
import Market from './pages/Market';
import Statistics from './pages/Statistics';
import Settings from './pages/Settings';
import Accounts from './pages/Accounts';
import Records from './pages/Records';
import AuthPage from './pages/AuthPage';
import { BrandMark } from './components/Layout';

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-paper flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <BrandMark size={52} />
        <p className="text-[14px] text-ink-muted">Loading...</p>
      </div>
    </div>
  );
}

function RequireAuth() {
  const { configured, authReady, user } = useData();
  // Local/demo mode (no Firebase config): no auth gate.
  if (!configured) return <Outlet />;
  // Wait for Firebase auth to resolve before deciding.
  if (!authReady) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function PublicOnly() {
  const { configured, authReady, user } = useData();
  if (!configured) return <Navigate to="/" replace />;
  if (!authReady) return <LoadingScreen />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnly />}>
          <Route path="/login" element={<AuthPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/records" element={<Records />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/assets" element={<Assets />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/investments" element={<Investments />} />
            <Route path="/market" element={<Market />} />
            <Route path="/statistics" element={<Statistics />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <DataProvider>
      <AppRoutes />
    </DataProvider>
  );
}
