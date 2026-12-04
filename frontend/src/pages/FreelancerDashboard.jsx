import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileText,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  Upload,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationAPI, portfolioAPI, projectAPI, proposalAPI } from '../services/api';
import WorkspaceSidebar from '../components/WorkspaceSidebar';
import ProjectCard from '../components/ProjectCard';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import { formatCurrency, formatDate, getStatusBadgeClass } from '../utils/formatters';

export default function FreelancerDashboard() {
  const { user, profileCompletion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [availableProjects, setAvailableProjects] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [portfolios, setPortfolios] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    let cancelled = false;
    async function loadDashboard() {
      try {
        const [openRes, propRes, assignedRes, notifRes, portRes] = await Promise.all([
          projectAPI.list({ status: 'Open', limit: 6 }),
          proposalAPI.getSent(),
          projectAPI.list({ assignedToMe: 'true', limit: 30 }),
          notificationAPI.list(),
          portfolioAPI.mine().catch(() => ({ data: { portfolios: [] } })),
        ]);
        if (!cancelled) {
          setAvailableProjects(openRes.data.projects || []);
          setProposals(propRes.data.proposals || []);
          setAssignedProjects(assignedRes.data.projects || []);
          setNotifications(notifRes.data.notifications || []);
          setPortfolios(portRes.data.portfolios || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const acceptedCount = useMemo(() => proposals.filter((p) => p.status === 'accepted').length, [proposals]);
  const activeProjects = useMemo(
    () =>
      assignedProjects.filter((p) =>
        ['Assigned', 'Contract Confirmed', 'In Progress', 'Milestone Submitted', 'Submitted for Review', 'Revision Requested'].includes(p.status)
      ),
    [assignedProjects]
  );
  const completedProjects = useMemo(
    () => assignedProjects.filter((p) => p.status === 'Completed'),
    [assignedProjects]
  );

  if (loading) return <LoadingSpinner label="Loading freelancer workspace..." />;

  const sidebarSections = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'explore', label: 'Explore Projects', icon: Search, count: availableProjects.length },
    { id: 'proposals', label: 'My Proposals', icon: FileText, count: proposals.length },
    { id: 'active', label: 'Active & Deliverables', icon: FolderKanban, count: activeProjects.length },
    { id: 'completed', label: 'Completed', icon: CheckCircle2, count: completedProjects.length },
    { id: 'profile', label: 'Profile, Resume & Portfolio', icon: Award },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: notifications.filter((n) => !n.isRead).length },
  ];

  const quickLinks = [
    { to: `/freelancers/${user._id}`, label: 'Public Profile', icon: User },
    { to: '/settings', label: 'Edit Profile & Resume', icon: Upload },
    { to: '/messages', label: 'Client Inbox', icon: MessageSquare },
    { to: '/payments', label: 'Earnings & Invoices', icon: CreditCard },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <section className="page-section">
      <div className="container">
        <div className="workspace-banner">
          <div>
            <span className="eyebrow" style={{ color: '#93c5fd' }}>
              Freelancer Hub &bull; Freelancer Workspace
            </span>
            <h1>Welcome back, {user.name}</h1>
            <p>
              Discover INR projects across 35+ domains, manage proposals &amp; resume, and deliver client milestones.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/projects" className="btn btn-primary">
              <Search size={16} />
              Explore Projects
            </Link>
            <Link to="/settings" className="btn btn-navy">
              <Upload size={16} />
              Resume &amp; Portfolio
            </Link>
          </div>
        </div>

        <div className="workspace-shell">
          <WorkspaceSidebar
            user={user}
            roleLabel="Freelancer Account"
            sections={sidebarSections}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            quickLinks={quickLinks}
          />

          <div className="workspace-main">
            {/* Profile completion banner */}
            <div
              className="card"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ flex: '1 1 320px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <strong>Profile Completion &amp; Match Readiness</strong>
                  <span style={{ fontWeight: 800, color: 'var(--accent)' }}>{profileCompletion}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${profileCompletion}%` }} />
                </div>
                <p className="form-hint" style={{ marginBottom: 0 }}>
                  {user.resume?.url
                    ? `Resume on file: ${user.resume.originalName || 'Uploaded'}`
                    : 'Upload your PDF/DOCX resume in Settings to attach it to proposals.'}
                </p>
              </div>
              <Link to="/settings" className="btn btn-secondary btn-sm">
                <Sparkles size={15} />
                {profileCompletion < 100 ? 'Complete Profile' : 'Edit Profile'}
              </Link>
            </div>

            {/* KPI Strip */}
            <div className="grid-4">
              <div className="card stat-card">
                <div className="stat-icon"><FileText size={20} /></div>
                <div>
                  <div className="stat-value">{proposals.length}</div>
                  <div className="stat-label">Submitted Proposals</div>
                </div>
              </div>
              <div className="card stat-card">
                <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="stat-value">{acceptedCount}</div>
                  <div className="stat-label">Accepted</div>
                </div>
              </div>
              <div className="card stat-card">
                <div className="stat-icon"><FolderKanban size={20} /></div>
                <div>
                  <div className="stat-value">{activeProjects.length}</div>
                  <div className="stat-label">Active Contracts</div>
                </div>
              </div>
              <div className="card stat-card">
                <div className="stat-icon"><Briefcase size={20} /></div>
                <div>
                  <div className="stat-value">{completedProjects.length}</div>
                  <div className="stat-label">Completed</div>
                </div>
              </div>
            </div>

            {activeTab === 'overview' && (
              <>
                <div className="grid-2">
                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <h3 style={{ margin: 0 }}>Recent Proposals</h3>
                      <Link to="/proposals" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent)' }}>
                        Manage all
                      </Link>
                    </div>
                    {proposals.length === 0 ? (
                      <p style={{ color: 'var(--slate-600)', margin: 0, fontSize: '0.9rem' }}>
                        You haven&apos;t submitted any proposals yet. Explore open projects to apply!
                      </p>
                    ) : (
                      <div style={{ display: 'grid', gap: 10 }}>
                        {proposals.slice(0, 4).map((p) => (
                          <div
                            key={p._id}
                            style={{
                              padding: 12,
                              borderRadius: 10,
                              border: '1px solid var(--border)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 10,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <Link
                                to={`/projects/${p.projectId?._id}`}
                                style={{ fontWeight: 600, fontSize: '0.92rem', display: 'block' }}
                              >
                                {p.projectId?.title || 'Project'}
                              </Link>
                              <span style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>
                                Bid <strong className="mono">{formatCurrency(p.proposedBudget)}</strong> &bull; {p.estimatedDuration}
                              </span>
                            </div>
                            <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <h3 style={{ margin: 0 }}>Recent Notifications</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('notifications')}
                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                      >
                        View all
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p style={{ color: 'var(--slate-600)', margin: 0, fontSize: '0.9rem' }}>
                        No notifications yet. Activity updates will appear here.
                      </p>
                    ) : (
                      <div style={{ display: 'grid', gap: 10 }}>
                        {notifications.slice(0, 4).map((n) => (
                          <div
                            key={n._id}
                            style={{
                              padding: 12,
                              borderRadius: 10,
                              background: n.isRead ? 'var(--slate-50)' : 'var(--accent-soft)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                              <strong style={{ fontSize: '0.86rem' }}>{n.title}</strong>
                              <span style={{ fontSize: '0.75rem', color: 'var(--slate-500)' }}>
                                {formatDate(n.createdAt)}
                              </span>
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                              {n.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div className="page-header" style={{ marginBottom: 16 }}>
                    <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Recommended Open Projects</h2>
                    <Link to="/projects" className="btn btn-secondary btn-sm">
                      Browse All Projects
                    </Link>
                  </div>
                  <div className="grid-3">
                    {availableProjects.slice(0, 3).map((project) => (
                      <ProjectCard key={project._id} project={project} />
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'explore' && (
              <div>
                <div className="page-header" style={{ marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>Open Marketplace Projects</h3>
                  <Link to="/projects" className="btn btn-primary btn-sm">
                    Open Full Search &amp; Filters
                  </Link>
                </div>
                <div className="grid-3">
                  {availableProjects.map((project) => (
                    <ProjectCard key={project._id} project={project} />
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'proposals' && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>My Submitted Proposals</h3>
                  <Link to="/proposals" className="btn btn-primary btn-sm">
                    Open Proposal Tracker
                  </Link>
                </div>
                {proposals.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No proposals submitted yet"
                    description="Browse open projects across 35+ domains and submit your tailored proposal."
                  />
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {proposals.map((p) => (
                      <div
                        key={p._id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          border: '1px solid var(--border)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div>
                          <Link to={`/projects/${p.projectId?._id}`} style={{ fontWeight: 700 }}>
                            {p.projectId?.title || 'Project'}
                          </Link>
                          <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)', marginTop: 3 }}>
                            Bid: <strong className="mono">{formatCurrency(p.proposedBudget)}</strong> &bull; {p.estimatedDuration}
                          </div>
                        </div>
                        <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(activeTab === 'active' || activeTab === 'completed') && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>
                    {activeTab === 'active' ? 'Active Contracts & Deliverables' : 'Completed Projects'}
                  </h3>
                  <Link to="/my-projects" className="btn btn-secondary btn-sm">
                    Open My Projects
                  </Link>
                </div>
                {(activeTab === 'active' ? activeProjects : completedProjects).length === 0 ? (
                  <EmptyState
                    icon={FolderKanban}
                    title={activeTab === 'active' ? 'No active contracts yet' : 'No completed projects yet'}
                    description="Accepted proposals appear here so you can submit milestone deliverables."
                  />
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {(activeTab === 'active' ? activeProjects : completedProjects).map((proj) => (
                      <div
                        key={proj._id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          border: '1px solid var(--border)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div>
                          <Link to={`/projects/${proj._id}`} style={{ fontWeight: 700 }}>
                            {proj.title}
                          </Link>
                          <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)', marginTop: 3 }}>
                            Client: {proj.clientId?.companyName || proj.clientId?.name} &bull;{' '}
                            <span className="mono">{formatCurrency(proj.budget)}</span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={getStatusBadgeClass(proj.status)}>{proj.status}</span>
                          <Link to={`/projects/${proj._id}`} className="btn btn-primary btn-sm">
                            Open Deliverables
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>Profile, Resume, Portfolio &amp; Credentials</h3>
                  <Link to="/settings" className="btn btn-primary btn-sm">
                    Manage in Settings
                  </Link>
                </div>
                <div className="grid-2" style={{ gap: 14 }}>
                  <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
                    <strong>Resume Status</strong>
                    <p style={{ fontSize: '0.85rem', color: 'var(--slate-600)', margin: '6px 0 0' }}>
                      {user.resume?.url ? `Uploaded: ${user.resume.originalName}` : 'No resume uploaded yet.'}
                    </p>
                  </div>
                  <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
                    <strong>Portfolio Items</strong>
                    <p style={{ fontSize: '0.85rem', color: 'var(--slate-600)', margin: '6px 0 0' }}>
                      {portfolios.length} published case studies
                    </p>
                  </div>
                  <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
                    <strong>Skills &amp; Domain</strong>
                    <p style={{ fontSize: '0.85rem', color: 'var(--slate-600)', margin: '6px 0 0' }}>
                      {user.primaryCategory || 'Not set'} &bull; {(user.skills || []).length} skills
                    </p>
                  </div>
                  <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
                    <strong>Education &amp; Certifications</strong>
                    <p style={{ fontSize: '0.85rem', color: 'var(--slate-600)', margin: '6px 0 0' }}>
                      {(user.education || []).length} education &bull; {(user.certifications || []).length} certifications
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Notifications</h3>
                {notifications.length === 0 ? (
                  <EmptyState icon={Bell} title="All caught up" description="No notifications yet." />
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {notifications.map((n) => (
                      <div
                        key={n._id}
                        style={{
                          padding: 12,
                          borderRadius: 10,
                          background: n.isRead ? 'var(--slate-50)' : 'var(--accent-soft)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong style={{ fontSize: '0.88rem' }}>{n.title}</strong>
                          <span style={{ fontSize: '0.75rem', color: 'var(--slate-500)' }}>
                            {formatDate(n.createdAt)}
                          </span>
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: '0.83rem', color: 'var(--slate-600)' }}>
                          {n.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
