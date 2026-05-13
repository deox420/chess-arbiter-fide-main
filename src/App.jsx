import { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Link } from 'react-router-dom';
import { Moon, Sun, LayoutDashboard, Trophy } from 'lucide-react';
import Logo from '@/components/Logo.jsx';
import Dashboard from '@/pages/Dashboard.jsx';
import TournamentList from '@/pages/TournamentList.jsx';
import TournamentDetail from '@/pages/TournamentDetail.jsx';

export default function App() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem('ca.theme');
    if (stored) return stored === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('ca.theme', dark ? 'dark' : 'light');
  }, [dark]);

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <header className="bg-surface border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group" aria-label="ChessArbiter home">
            <Logo size={28} />
            <span className="text-lg tracking-tight font-medium">ChessArbiter</span>
          </Link>
          <nav className="flex items-center gap-1 ml-2" aria-label="Primary">
            <NavLinkItem to="/" end icon={<LayoutDashboard size={16} />}>Dashboard</NavLinkItem>
            <NavLinkItem to="/tournaments" icon={<Trophy size={16} />}>Tournaments</NavLinkItem>
          </nav>
          <div className="ml-auto">
            <button
              type="button"
              onClick={() => setDark((v) => !v)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-surface-2 text-muted hover:text-text"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto w-full px-4 py-6 flex-1">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tournaments" element={<TournamentList />} />
          <Route path="/tournaments/:id" element={<TournamentDetail />} />
        </Routes>
      </main>
      <footer className="border-t border-border py-4 text-xs text-faint text-center">
        ChessArbiter · FIDE-compliant tournament management
      </footer>
    </div>
  );
}

function NavLinkItem({ to, end, icon, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ' +
        (isActive ? 'bg-primary-soft text-primary font-medium' : 'text-muted hover:text-text hover:bg-surface-2')
      }
    >
      {icon}
      {children}
    </NavLink>
  );
}
