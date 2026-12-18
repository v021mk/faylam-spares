import { useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import {
  HashRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  Outlet,
  useNavigate,
  Link
} from 'react-router-dom';

import {
  LayoutDashboard,
  Receipt,
  Package,
  ShoppingCart,
  LogOut,
  RefreshCw,
  Truck,
  ClipboardList,
  CalendarDays,
  Bell
} from 'lucide-react';

import '@fontsource/barlow-semi-condensed/600.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import './styles.css';

import { Store, useStore } from './store';
import Login from './Login';
import Dashboard from './Dashboard';
import Pos from './Pos';
import Products from './Products';
import Sales from './Sales';
import Suppliers from './Suppliers';
import Purchases from './Purchases';
import LowStock from './LowStock';
import Reports from './Reports';
import RentSettings from './RentSettings';
import Notifications from './Notifications';
import WelcomeScreen from './WelcomeScreen';

const NAV = {
  owner: [
    ['/owner', LayoutDashboard, 'Home'],
    ['/owner/sales', Receipt, 'Sales'],
    ['/owner/products', Package, 'Products'],
    ['/owner/suppliers', Truck, 'Suppliers'],
    ['/owner/purchases', ClipboardList, 'Purchases'],
    ['/owner/reports', ClipboardList, 'Reports'],
    ['/owner/rent', CalendarDays, 'Rent']
  ],
  cashier: [
    ['/pos', ShoppingCart, 'Sell'],
    ['/pos/sales', Receipt, 'History']
  ]
};

function Layout({ role }) {
  const {
    user,
    role: currentRole,
    connection,
    loading,
    refreshData,
    logout,
    unreadNotifications
  } = useStore();

  const navigate = useNavigate();

  if (!user || currentRole !== role) {
    return <Navigate to="/" replace />;
  }

  async function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="shell">
      <nav>
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '12px 8px 20px'
          }}
        >
          <img
            src="/faylam-logo.png"
            alt="FAYLAM SPARES"
            style={{
              width: '150px',
              height: '100px',
              objectFit: 'contain',
              display: 'block'
            }}
          />
        </div>

        {NAV[role].map(([to, Icon, label]) => (
          <NavLink key={to} to={to} end>
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}

        <button onClick={handleLogout}>
          <LogOut size={20} />
          Log out
        </button>
      </nav>

      <main>
        <div className="status">
          <span className={'dot ' + connection} />

          <span>
            {connection === 'online'
              ? 'Server connected'
              : connection === 'checking'
                ? 'Checking server...'
                : 'Server disconnected'}
          </span>

          {role === 'owner' && (
            <Link
              to="/owner/notifications"
              title="Open notifications"
              aria-label={`Notifications, ${unreadNotifications} unread`}
              style={{
                marginLeft: 'auto',
                position: 'relative',
                width: '40px',
                height: '40px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--silver)',
                borderRadius: '10px',
                color: 'var(--navy)',
                textDecoration: 'none',
                background: '#fff'
              }}
            >
              <Bell size={21} />

              {unreadNotifications > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-7px',
                  right: '-7px',
                  minWidth: '19px',
                  height: '19px',
                  padding: '0 4px',
                  borderRadius: '20px',
                  background: '#D92D20',
                  color: '#fff',
                  fontSize: '11px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid #fff'
                }}>
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={refreshData}
            disabled={loading}
            title="Refresh data"
          >
            <RefreshCw size={16} />
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <Outlet />
      </main>
    </div>
  );
}

function App() {
  const [showWelcome, setShowWelcome] = useState(() => {
    try {
      return !sessionStorage.getItem('faylamWelcomeSeen');
    } catch {
      return true;
    }
  });

  const handleWelcomeComplete = useCallback(() => {
    try {
      sessionStorage.setItem('faylamWelcomeSeen', '1');
    } catch {
      // Continue even if browser storage is unavailable.
    }

    setShowWelcome(false);
  }, []);

  return (
    <>
      <Store>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Login />} />

            <Route path="/owner" element={<Layout role="owner" />}>
              <Route index element={<Dashboard />} />
              <Route path="sales" element={<Sales />} />
              <Route path="products" element={<Products />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="purchases" element={<Purchases />} />
              <Route path="reports" element={<Reports />} />
              <Route path="low-stock" element={<LowStock />} />
              <Route path="rent" element={<RentSettings />} />
              <Route path="notifications" element={<Notifications />} />
            </Route>

            <Route path="/pos" element={<Layout role="cashier" />}>
              <Route index element={<Pos />} />
              <Route path="sales" element={<Sales />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </Store>

      {showWelcome && (
        <WelcomeScreen onComplete={handleWelcomeComplete} />
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
