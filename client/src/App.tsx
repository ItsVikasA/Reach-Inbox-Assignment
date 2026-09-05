import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ComposePage } from './pages/ComposePage';
import { EmailDetailPage } from './pages/EmailDetailPage';
import { ToastHost, Spinner } from './components/ui/ui';
import { authApi } from './services/authApi';

function Guard({ children }: { children: JSX.Element }) {
  const [state, setState] = useState<'loading' | 'ok' | 'no'>('loading');
  useEffect(() => {
    authApi.me().then(() => setState('ok')).catch(() => setState('no'));
  }, []);
  if (state === 'loading') return <div className="min-h-screen flex items-center justify-center"><Spinner /></div>;
  if (state === 'no') return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<Guard><DashboardPage /></Guard>} />
        <Route path="/compose" element={<Guard><ComposePage /></Guard>} />
        <Route path="/email/:id" element={<Guard><EmailDetailPage /></Guard>} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <ToastHost />
    </BrowserRouter>
  );
}
