import { Link } from 'react-router-dom';
import { getInitials } from '../utils/formatters';

export default function WorkspaceSidebar({
  user,
  roleLabel,
  sections = [],
  activeTab,
  onSelectTab,
  quickLinks = [],
}) {
  return (
    <aside className="workspace-sidebar" aria-label={`${roleLabel} workspace navigation`}>
      <div className="workspace-user-pill">
        <div className="workspace-avatar">
          {user?.profileImage ? (
            <img
              src={user.profileImage}
              alt={user.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            getInitials(user?.name)
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.92rem',
              color: 'var(--ink-900)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {user?.name}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--slate-500)', fontWeight: 600 }}>
            {roleLabel} &bull; INR (&#8377;)
          </div>
        </div>
      </div>

      <div className="workspace-nav-group">
        <div className="workspace-nav-label">Workspace</div>
        {sections.map((sec) => {
          const Icon = sec.icon;
          const isActive = activeTab === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              className={`workspace-nav-btn ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(sec.id)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                {Icon && <Icon size={16} />}
                {sec.label}
              </span>
              {typeof sec.count === 'number' && (
                <span className="workspace-nav-count">{sec.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {quickLinks.length > 0 && (
        <div className="workspace-nav-group" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <div className="workspace-nav-label">Shortcuts</div>
          {quickLinks.map((lnk) => {
            const Icon = lnk.icon;
            return (
              <Link key={lnk.to} to={lnk.to} className="workspace-nav-btn">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  {Icon && <Icon size={16} />}
                  {lnk.label}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </aside>
  );
}
