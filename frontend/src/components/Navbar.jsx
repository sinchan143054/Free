import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Bell,
  CreditCard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Shield,
  User,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { notificationAPI } from '../services/api';
import { getInitials } from '../utils/formatters';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await notificationAPI.list();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Silent background refresh
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 25000);

    const token = localStorage.getItem('freelancer_token');
    let socket = null;
    if (token) {
      const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
      socket = io(socketUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });
      socket.on('notification:message', () => {
        fetchNotifications();
      });
    }

    return () => {
      clearInterval(interval);
      if (socket) socket.disconnect();
    };
  }, [isAuthenticated, fetchNotifications]);

  const handleMarkRead = async (notif) => {
    if (!notif.isRead) {
      try {
        await notificationAPI.markRead(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    const target = notif.link || (notif.relatedProjectId ? `/projects/${notif.relatedProjectId}` : '');
    if (target) {
      setNotifOpen(false);
      navigate(target);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'client'
      ? '/dashboard/client'
      : '/dashboard/freelancer';

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={() => setMobileOpen(false)}>
          <BrandLogo size={34} light />
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/projects" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Projects
          </NavLink>
          <NavLink to="/services" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Services
          </NavLink>
          <NavLink to="/freelancers" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Talent
          </NavLink>
          {isAuthenticated && (
            <>
              <NavLink
                to={dashboardPath}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {user.role === 'admin' ? 'Admin' : 'Dashboard'}
              </NavLink>
              {user.role === 'client' && (
                <NavLink
                  to="/post-project"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  Post Project
                </NavLink>
              )}
              {user.role !== 'admin' && (
                <>
                  <NavLink
                    to="/proposals"
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    Proposals
                  </NavLink>
                  <NavLink
                    to="/my-projects"
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    My Projects
                  </NavLink>
                </>
              )}
            </>
          )}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <Link to="/messages" className="icon-btn" title="Messages" aria-label="Messages">
                <MessageSquare size={17} />
              </Link>
              <Link to="/payments" className="icon-btn" title="Payments & Invoices" aria-label="Payments">
                <CreditCard size={17} />
              </Link>

              <button
                type="button"
                className="icon-btn"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <div className="notif-header">
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--accent)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="notif-list">
                    {notifications.length === 0 ? (
                      <div style={{ padding: 20, textAlign: 'center', color: 'var(--slate-500)', fontSize: '0.86rem' }}>
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          className={`notif-item ${!n.isRead ? 'unread' : ''}`}
                          onClick={() => handleMarkRead(n)}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{n.title}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginTop: 2 }}>
                            {n.message}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <Link
                to={user.role === 'freelancer' ? `/freelancers/${user._id}` : '/settings'}
                className="icon-btn"
                title={`${user.name} (${user.role})`}
                aria-label="Profile"
              >
                {user.profileImage ? (
                  <img
                    src={user.profileImage}
                    alt={user.name}
                    style={{ width: 38, height: 38, borderRadius: 10, objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{getInitials(user.name)}</span>
                )}
              </Link>

              <Link to="/settings" className="icon-btn" title="Profile Settings" aria-label="Settings">
                <Settings size={17} />
              </Link>

              {user.role === 'admin' && (
                <Link to="/admin" className="icon-btn" title="Admin Console" aria-label="Admin Console">
                  <Shield size={17} />
                </Link>
              )}

              <button
                type="button"
                className="icon-btn"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-navy btn-sm">
                Log In
              </Link>
              <Link to="/get-started" className="btn btn-primary btn-sm">
                Join Free
              </Link>
            </>
          )}

          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-drawer">
          <Link to="/projects" className="nav-link" onClick={() => setMobileOpen(false)}>
            Explore Projects
          </Link>
          <Link to="/services" className="nav-link" onClick={() => setMobileOpen(false)}>
            Browse Services
          </Link>
          <Link to="/freelancers" className="nav-link" onClick={() => setMobileOpen(false)}>
            Browse Talent
          </Link>
          {isAuthenticated ? (
            <>
              <Link to={dashboardPath} className="nav-link" onClick={() => setMobileOpen(false)}>
                Dashboard
              </Link>
              {user.role === 'client' && (
                <Link to="/post-project" className="nav-link" onClick={() => setMobileOpen(false)}>
                  Post a Project
                </Link>
              )}
              <Link to="/proposals" className="nav-link" onClick={() => setMobileOpen(false)}>
                Proposals
              </Link>
              <Link to="/my-projects" className="nav-link" onClick={() => setMobileOpen(false)}>
                My Projects
              </Link>
              <Link to="/messages" className="nav-link" onClick={() => setMobileOpen(false)}>
                Messages
              </Link>
              <Link to="/payments" className="nav-link" onClick={() => setMobileOpen(false)}>
                Payments &amp; Invoices
              </Link>
              {user.role === 'freelancer' && (
                <Link
                  to={`/freelancers/${user._id}`}
                  className="nav-link"
                  onClick={() => setMobileOpen(false)}
                >
                  <User size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Public Profile
                </Link>
              )}
              <Link to="/settings" className="nav-link" onClick={() => setMobileOpen(false)}>
                Profile Settings
              </Link>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <Link to="/login" className="btn btn-navy btn-sm" onClick={() => setMobileOpen(false)}>
                Log In
              </Link>
              <Link to="/get-started" className="btn btn-primary btn-sm" onClick={() => setMobileOpen(false)}>
                Join Free
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
