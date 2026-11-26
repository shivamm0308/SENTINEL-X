import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ShieldAlert,
  Activity,
  Search,
  AlertTriangle,
  FolderLock,
  Cpu,
  FlaskConical,
  FileText,
  Settings,
  LogOut,
  Menu,
  Crosshair
} from 'lucide-react';

const navItems = [
  { name: 'SOC Overview', path: '/', icon: Activity },
  { name: 'Threat Detection', path: '/threat-detection', icon: ShieldAlert },
  { name: 'Event Explorer', path: '/events', icon: Search },
  { name: 'Incidents', path: '/incidents', icon: AlertTriangle },
  { name: 'Investigation Workspace', path: '/investigation', icon: Crosshair },
  { name: 'Evidence Vault', path: '/evidence', icon: FolderLock },
  { name: 'Explainable AI (SHAP)', path: '/explainable-ai', icon: Cpu },
  { name: 'Research Lab', path: '/research-lab', icon: FlaskConical },
  { name: 'Audit Logs', path: '/audit-logs', icon: FileText },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export const DashboardLayout: React.FC = () => {
  const { user, isDemoSession, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getPageTitle = () => {
    const item = navItems.find((n) => n.path === location.pathname);
    return item ? item.name : 'Console';
  };

  return (
    <div className="flex h-screen bg-[#070b14] text-slate-100 overflow-hidden font-sans">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0a101f] border-r border-slate-800/80 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800/80 bg-[#080d1a]">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-wider text-white">
                SENTINEL<span className="text-cyan-400">-X</span>
              </span>
              <p className="text-[10px] uppercase font-mono tracking-widest text-cyan-500/80 font-bold">
                SOC PLATFORM
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-sm shadow-cyan-950'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User profile & logout bottom */}
        <div className="p-4 border-t border-slate-800/80 bg-[#080d1a]/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-400 font-semibold text-xs">
                {user?.username?.slice(0, 2).toUpperCase() || 'SX'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200 truncate">
                  {user?.full_name || user?.username}
                </p>
                <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/50 uppercase">
                  {user?.role}
                </span>
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <header className="h-16 bg-[#0a101f]/80 backdrop-blur border-b border-slate-800/80 flex items-center justify-between px-4 sm:px-6 z-10">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-100 flex items-center space-x-2">
              <span>{getPageTitle()}</span>
            </h1>
          </div>

          <div className="flex items-center space-x-4">
            <span className="hidden md:block text-[11px] font-mono text-slate-500">
              {currentTime.toLocaleTimeString()} UTC+5:30
            </span>
            {isDemoSession ? (
              <div className="flex items-center space-x-2 bg-amber-950/60 border border-amber-600/40 px-3 py-1 rounded-full text-xs">
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                <span className="text-amber-200 font-mono text-[11px]">DEMO DATA MODE</span>
              </div>
            ) : (
              <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 px-3 py-1 rounded-full text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-slate-300 font-mono text-[11px]">CORE ENGINE ONLINE</span>
              </div>
            )}
          </div>
        </header>

        {/* Main View Container */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#070b14]">
          <div className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

