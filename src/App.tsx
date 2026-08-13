import { type ReactNode, useState } from 'react';
import {
  LayoutDashboard, Building2, Users, CalendarCheck, Calculator,
  Wallet, Landmark, FileText, BarChart3, FileSpreadsheet, Settings,
  Menu, X, Shield, UserCog,
} from 'lucide-react';
import { useRole, RoleProvider } from '@/context/RoleContext';
import { useHashRoute } from '@/hooks/useHashRoute';

interface NavItem {
  path: string;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { path: '/clients', label: 'Clients & Contracts', icon: <Building2 size={18} /> },
  { path: '/workers', label: 'Workers', icon: <Users size={18} /> },
  { path: '/attendance', label: 'Attendance', icon: <CalendarCheck size={18} /> },
  { path: '/payroll', label: 'Payroll', icon: <Calculator size={18} />, adminOnly: true },
  { path: '/advances', label: 'Advances', icon: <Wallet size={18} /> },
  { path: '/payments', label: 'Payments Ledger', icon: <Landmark size={18} />, adminOnly: true },
  { path: '/invoices', label: 'Invoicing', icon: <FileText size={18} />, adminOnly: true },
  { path: '/reports', label: 'Reports', icon: <BarChart3 size={18} />, adminOnly: true },
  { path: '/p9', label: 'P9 Forms', icon: <FileSpreadsheet size={18} />, adminOnly: true },
  { path: '/settings', label: 'Settings', icon: <Settings size={18} />, adminOnly: true },
];

function Sidebar({ route, navigate }: { route: string; navigate: (p: string) => void }) {
  const { role, setRole, isAdmin } = useRole();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = NAV_ITEMS.filter((i) => !i.adminOnly || isAdmin);

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile header */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Shield size={18} />
          </div>
          <span className="font-bold text-slate-900">Livoxxy</span>
        </div>
        <button onClick={() => setMobileOpen(!mobileOpen)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 transform border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Shield size={20} />
            </div>
            <div>
              <p className="font-bold text-slate-900 leading-tight">Livoxxy</p>
              <p className="text-xs text-slate-500 leading-tight">Accounts & Payroll</p>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            {items.map((item) => {
              const active = route === item.path || route.startsWith(item.path + '/');
              return (
                <button
                  key={item.path}
                  onClick={() => handleNav(item.path)}
                  className={`mb-0.5 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-3">
            <div className="mb-2 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <UserCog size={16} className="text-slate-500" />
              <span className="text-xs font-medium text-slate-500">Active Role</span>
            </div>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
              <button
                onClick={() => setRole('admin')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${role === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Admin
              </button>
              <button
                onClick={() => setRole('supervisor')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${role === 'supervisor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Supervisor
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

import { lazy, Suspense } from 'react';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Clients = lazy(() => import('@/pages/Clients'));
const Workers = lazy(() => import('@/pages/Workers'));
const Attendance = lazy(() => import('@/pages/Attendance'));
const Payroll = lazy(() => import('@/pages/Payroll'));
const Advances = lazy(() => import('@/pages/Advances'));
const Payments = lazy(() => import('@/pages/Payments'));
const Invoices = lazy(() => import('@/pages/Invoices'));
const Reports = lazy(() => import('@/pages/Reports'));
const P9 = lazy(() => import('@/pages/P9'));
const Settings = lazy(() => import('@/pages/Settings'));

function Router() {
  const { route, navigate } = useHashRoute();
  const { isAdmin } = useRole();

  const renderPage = () => {
    if (route.startsWith('/clients')) return <Clients />;
    if (route.startsWith('/workers')) return <Workers />;
    if (route.startsWith('/attendance')) return <Attendance />;
    if (route.startsWith('/payroll')) return isAdmin ? <Payroll /> : <NoAccess />;
    if (route.startsWith('/advances')) return <Advances />;
    if (route.startsWith('/payments')) return isAdmin ? <Payments /> : <NoAccess />;
    if (route.startsWith('/invoices')) return isAdmin ? <Invoices /> : <NoAccess />;
    if (route.startsWith('/reports')) return isAdmin ? <Reports /> : <NoAccess />;
    if (route.startsWith('/p9')) return isAdmin ? <P9 /> : <NoAccess />;
    if (route.startsWith('/settings')) return isAdmin ? <Settings /> : <NoAccess />;
    return <Dashboard />;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar route={route} navigate={navigate} />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8 lg:py-8">
          <Suspense fallback={<div className="flex items-center justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" /></div>}>
            {renderPage()}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function NoAccess() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <Shield size={48} className="text-slate-300" />
      <p className="mt-4 text-lg font-semibold text-slate-700">Admin access required</p>
      <p className="mt-1 text-sm text-slate-500">Switch to the Admin role from the sidebar to view this page.</p>
    </div>
  );
}

export default function App() {
  return (
    <RoleProvider>
      <Router />
    </RoleProvider>
  );
}
