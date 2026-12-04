import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  CreditCard,
  FileText,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Settings,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { notificationAPI, projectAPI, proposalAPI } from '../services/api';
import WorkspaceSidebar from '../components/WorkspaceSidebar';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import { formatCurrency, formatDate, getStatusBadgeClass } from '../utils/formatters';

export default function ClientDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [projectFilter, setProjectFilter] = useState('all');
  const [projects, setProjects] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    let cancelled = false;
    async function loadDashboard() {
      try {
        const [projRes, propRes, notifRes] = await Promise.all([
          projectAPI.list({ mine: 'true', limit: 50 }),
          proposalAPI.getReceived(),
          notificationAPI.list(),
        ]);
        if (!cancelled) {
          setProjects(projRes.data.projects || []);
          setProposals(propRes.data.proposals || []);
          setNotifications(notifRes.data.notifications || []);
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

  const draftProjects = useMemo(() => projects.filter((p) => p.status === 'Draft'), [projects]);
  const activeProjects = useMemo(
    () =>
      projects.filter((p) =>
        ['Open', 'Assigned', 'Contract Confirmed', 'In Progress', 'Milestone Submitted', 'Submitted for Review', 'Revision Requested'].includes(p.status)
      ),
    [projects]
  );
  const completedProjects = useMemo(() => projects.filter((p) => p.status === 'Completed'), [projects]);
  const shortlistedProposals = useMemo(() => proposals.filter((p) => p.isShortlisted), [proposals]);
  const hiredProjects = useMemo(() => projects.filter((p) => Boolean(p.assignedFreelancerId)), [projects]);

  const filteredProjects = useMemo(() => {
    if (projectFilter === 'draft') return draftProjects;
    if (projectFilter === 'active') return activeProjects;
    if (projectFilter === 'completed') return completedProjects;
    return projects;
  }, [projectFilter, projects, draftProjects, activeProjects, completedProjects]);

  if (loading) return <LoadingSpinner label="Loading client workspace..." />;

  const sidebarSections = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'My Projects', icon: FolderKanban, count: projects.length },
    { id: 'proposals', label: 'Proposals', icon: FileText, count: proposals.length },
    { id: 'shortlisted', label: 'Shortlisted', icon: Star, count: shortlistedProposals.length },
    { id: 'hired', label: 'Hired & Contracts', icon: UserCheck, count: hiredProjects.length },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: notifications.filter((n) => !n.isRead).length },
  ];

  const quickLinks = [
    { to: '/post-project', label: 'Post New Project', icon: Plus },
    { to: '/freelancers', label: 'Browse Talent', icon: Users },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/payments', label: 'Payments (Paytm Demo)', icon: CreditCard },
    { to: '/settings', label: 'Profile & Settings', icon: Settings },
  ];

  return (
    <section className="page-section">
      <div className="container">
        <div className="workspace-banner">
          <div>
            <span className="eyebrow" style={{ color: '#93c5fd' }}>
              Freelancer Hub &bull; Client Workspace
            </span>
            <h1>Welcome back, {user.name}</h1>
            <p>
              {user.companyName ? `${user.companyName} • ` : ''}
              Publish INR projects, review resumes &amp; proposals, manage milestones, and hire Indian specialists.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/post-project" className="btn btn-primary">
              <Plus size={16} />
              Post New Project
            </Link>
            <Link to="/proposals" className="btn btn-navy">
              Review Proposals ({proposals.length})
            </Link>
          </div>
        </div>

        <div className="workspace-shell">
          <WorkspaceSidebar
            user={user}
            roleLabel="Client Account"
            sections={sidebarSections}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            quickLinks={quickLinks}
          />

          <div className="workspace-main">
            {/* KPI Strip */}
            <div className="grid-4">
              <div className="card stat-card">
                <div className="stat-icon"><Briefcase size={20} /></div>
                <div>
                  <div className="stat-value">{projects.length}</div>
                  <div className="stat-label">Total Projects</div>
                </div>
              </div>
              <div className="card stat-card">
                <div className="stat-icon"><FolderKanban size={20} /></div>
                <div>
                  <div className="stat-value">{activeProjects.length}</div>
                  <div className="stat-label">Active &amp; Open</div>
                </div>
              </div>
              <div className="card stat-card">
                <div className="stat-icon"><FileText size={20} /></div>
                <div>
                  <div className="stat-value">{proposals.length}</div>
                  <div className="stat-label">Proposals Received</div>
                </div>
              </div>
              <div className="card stat-card">
                <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="stat-value">{completedProjects.length}</div>
                  <div className="stat-label">Completed</div>
                </div>
              </div>
            </div>

            {activeTab === 'overview' && (
              <>
                <div className="quick-action-grid">
                  <Link to="/post-project" className="quick-action-card">
                    <Plus size={18} color="var(--accent)" />
                    <span>Post New Project</span>
                  </Link>
                  <Link to="/proposals" className="quick-action-card">
                    <FileText size={18} color="var(--teal)" />
                    <span>Inspect Proposals</span>
                  </Link>
                  <Link to="/messages" className="quick-action-card">
                    <MessageSquare size={18} color="var(--accent)" />
                    <span>Client Inbox</span>
                  </Link>
                  <Link to="/payments" className="quick-action-card">
                    <CreditCard size={18} color="var(--amber)" />
                    <span>Paytm Ledger (Demo)</span>
                  </Link>
                </div>

                <div className="grid-2">
                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <h3 style={{ margin: 0 }}>Latest Received Proposals</h3>
                      <Link to="/proposals" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent)' }}>
                        View all
                      </Link>
                    </div>
                    {proposals.length === 0 ? (
                      <p style={{ color: 'var(--slate-600)', margin: 0, fontSize: '0.9rem' }}>
                        No proposals received yet. Publish a project to attract Indian specialists.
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
                              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                                {p.freelancerId?.name} &rarr; {p.projectId?.title}
                              </div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>
                                {formatCurrency(p.proposedBudget)} &bull; {p.estimatedDuration}
                              </div>
                            </div>
                            <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <h3 style={{ margin: 0 }}>Recent Activity</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('notifications')}
                        style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
                      >
                        All alerts
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p style={{ color: 'var(--slate-600)', margin: 0, fontSize: '0.9rem' }}>
                        Project updates, proposals, and deliverable alerts will appear here.
                      </p>
                    ) : (
                      <div style={{ display: 'grid', gap: 10 }}>
                        {notifications.slice(0, 4).map((n) => (
                          <div key={n._id} style={{ padding: 12, borderRadius: 10, background: 'var(--slate-50)' }}>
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
              </>
            )}

            {activeTab === 'projects' && (
              <div className="card">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>My Projects</h3>
                  <div className="tabs" style={{ marginBottom: 0 }}>
                    {[
                      { id: 'all', label: `All (${projects.length})` },
                      { id: 'draft', label: `Drafts (${draftProjects.length})` },
                      { id: 'active', label: `Active (${activeProjects.length})` },
                      { id: 'completed', label: `Completed (${completedProjects.length})` },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`tab-btn ${projectFilter === f.id ? 'active' : ''}`}
                        onClick={() => setProjectFilter(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredProjects.length === 0 ? (
                  <EmptyState
                    icon={FolderKanban}
                    title="No projects in this view"
                    description="Create a new project brief or switch filter tabs."
                    action={
                      <Link to="/post-project" className="btn btn-primary btn-sm">
                        Post New Project
                      </Link>
                    }
                  />
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {filteredProjects.map((proj) => (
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
                          <Link to={`/projects/${proj._id}`} style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                            {proj.title}
                          </Link>
                          <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)', marginTop: 3 }}>
                            {proj.category} {proj.subdomain ? `• ${proj.subdomain}` : ''} &bull;{' '}
                            <span className="mono">{formatCurrency(proj.budget)}</span> &bull; {proj.proposalCount ?? 0} proposals
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={getStatusBadgeClass(proj.status)}>{proj.status}</span>
                          <Link to={`/projects/${proj._id}/edit`} className="btn btn-secondary btn-sm">
                            Edit
                          </Link>
                          <Link to={`/projects/${proj._id}`} className="btn btn-primary btn-sm">
                            Manage
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(activeTab === 'proposals' || activeTab === 'shortlisted') && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <h3 style={{ margin: 0 }}>
                    {activeTab === 'shortlisted' ? 'Shortlisted Freelancers' : 'Received Proposals'}
                  </h3>
                  <Link to="/proposals" className="btn btn-primary btn-sm">
                    Open Full Proposal Manager
                  </Link>
                </div>
                {(activeTab === 'shortlisted' ? shortlistedProposals : proposals).length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title={activeTab === 'shortlisted' ? 'No shortlisted applicants yet' : 'No proposals received yet'}
                    description="Shortlisted candidates and incoming freelancer proposals will appear here."
                  />
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {(activeTab === 'shortlisted' ? shortlistedProposals : proposals).map((p) => (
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
                          <div style={{ fontWeight: 700 }}>
                            {p.freelancerId?.name} &rarr; {p.projectId?.title}
                          </div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)', marginTop: 3 }}>
                            Bid: <strong className="mono">{formatCurrency(p.proposedBudget)}</strong> &bull; {p.estimatedDuration}
                            {p.resumeUrl ? ' • Resume Attached' : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                          <Link to="/proposals" className="btn btn-secondary btn-sm">
                            Review
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'hired' && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Hired Freelancers, Contracts &amp; Milestones</h3>
                {hiredProjects.length === 0 ? (
                  <EmptyState
                    icon={UserCheck}
                    title="No active hires yet"
                    description="Accept a proposal on any open project to create a contract and manage milestones."
                  />
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {hiredProjects.map((proj) => (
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
                            Hired: <strong>{proj.assignedFreelancerId?.name || 'Assigned Freelancer'}</strong> &bull;{' '}
                            {proj.milestones?.length || 0} milestones &bull; {formatCurrency(proj.budget)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={getStatusBadgeClass(proj.status)}>{proj.status}</span>
                          <Link to={`/projects/${proj._id}`} className="btn btn-primary btn-sm">
                            Milestones &amp; Deliverables
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
