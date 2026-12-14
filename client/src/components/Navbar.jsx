import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import {
  DashboardIcon, ListIcon, LogoutIcon, PiggyBankIcon, TagIcon, TargetIcon, UserIcon, WalletIcon,
} from './Icons.jsx';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: DashboardIcon, end: true },
  // Hidden in the phone tab bar to keep it uncluttered; reached from the dashboard there
  { to: '/transactions', label: 'Transactions', icon: ListIcon, desktopOnly: true },
  { to: '/budgets', label: 'Budgets', icon: TargetIcon },
  { to: '/goals', label: 'Goals', icon: PiggyBankIcon },
  { to: '/categories', label: 'Categories', icon: TagIcon },
  { to: '/profile', label: 'Profile', icon: UserIcon },
];

// Sidebar on laptops, bottom tab bar on phones.
// On phones, Transactions and Log out are hidden from the bar: the dashboard links to
// Transactions, and Log out is on the Profile page.
export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <aside className="sidebar">
      <Link to="/" className="sidebar-brand" aria-label="SpendSave, go to dashboard">
        <span className="logo"><WalletIcon size={20} /></span>
        <span>SpendSave</span>
      </Link>

      <nav className="sidebar-nav" aria-label="Main">
        {LINKS.map(({ to, label, icon: Icon, end, desktopOnly }) => (
          <NavLink key={to} to={to} end={end} className={desktopOnly ? 'desktop-only' : undefined}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <Link to="/profile" className="sidebar-user" title="Your profile">
          <span className="avatar">{(user?.name || user?.email)?.[0]?.toUpperCase()}</span>
          <span className="sidebar-who">
            {user?.name && <span className="sidebar-name">{user.name}</span>}
            <span className="sidebar-email">{user?.email}</span>
          </span>
        </Link>
        <button type="button" className="sidebar-logout" onClick={logout}>
          <LogoutIcon size={18} />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}
