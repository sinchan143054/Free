import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, FolderTree, Layers, Shield, Users } from 'lucide-react';
import { adminAPI, categoryAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingState';
import { extractErrorMessage, formatDate, getStatusBadgeClass } from '../utils/formatters';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({});
  const [logs, setLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [reports, setReports] = useState([]);

  // New Category form
  const [catName, setCatName] = useState('');
  const [catGroup, setCatGroup] = useState('Technology & Engineering');
  const [catDesc, setCatDesc] = useState('');
  const [catSubdomains, setCatSubdomains] = useState('');
  const [catSkills, setCatSkills] = useState('');
  const [editingCat, setEditingCat] = useState(null);
  const [editSubdomainsText, setEditSubdomainsText] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, usrRes, catRes, svcRes, dispRes, repRes] = await Promise.all([
        adminAPI.overview(),
        adminAPI.users(),
        categoryAPI.list(),
        adminAPI.services(),
        adminAPI.disputes(),
        adminAPI.reports(),
      ]);
      setStats(ovRes.data.stats || {});
      setLogs(ovRes.data.recentLogs || []);
      setUsers(usrRes.data.users || []);
      setCategories(catRes.data.categories || []);
      setServices(svcRes.data.services || []);
      setDisputes(dispRes.data.disputes || []);
      setReports(repRes.data.reports || []);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleUser = async (u, field) => {
    try {
      await adminAPI.updateUser(u._id, { [field]: !u[field] });
      showToast('User status updated.', 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await adminAPI.createCategory({
        name: catName.trim(),
        group: catGroup,
        description: catDesc.trim(),
        subdomains: catSubdomains,
        suggestedSkills: catSkills,
      });
      setCatName('');
      setCatDesc('');
      setCatSubdomains('');
      setCatSkills('');
      showToast('Domain & subdomains created!', 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleSaveSubdomains = async (e) => {
    e.preventDefault();
    if (!editingCat) return;
    try {
      await adminAPI.updateCategory(editingCat._id, {
        subdomains: editSubdomainsText,
      });
      showToast(`Subdomains updated for ${editingCat.name}`, 'success');
      setEditingCat(null);
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleModerateService = async (id, status) => {
    try {
      await adminAPI.moderateService(id, status);
      showToast(`Service set to ${status}.`, 'info');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleResolveDispute = async (projectId, resolutionStatus) => {
    const note = window.prompt(`Enter resolution note for marking as ${resolutionStatus}:`, 'Reviewed by Trust & Safety');
    if (note === null) return;
    try {
      await adminAPI.resolveDispute(projectId, { resolutionStatus, resolutionNote: note });
      showToast('Dispute resolved.', 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleUpdateReport = async (reportId, status) => {
    try {
      await adminAPI.updateReport(reportId, { status, adminNote: `Marked ${status} by admin.` });
      showToast(`Report marked ${status}.`, 'success');
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading Admin Trust & Safety console..." />;

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">Trust &amp; Governance</span>
            <h1 className="page-title">Administration Console</h1>
            <p className="page-subtitle">
              Manage users, categories, service moderation, disputes, safety reports, and audit logs.
            </p>
          </div>
          <span className="badge badge-danger">Admin Only</span>
        </div>

        <div className="grid-4" style={{ marginBottom: 24 }}>
          <div className="card stat-card">
            <div className="stat-icon"><Users size={20} /></div>
            <div>
              <div className="stat-value mono">{stats.usersCount || 0}</div>
              <div className="stat-label">Total Users</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon"><FolderTree size={20} /></div>
            <div>
              <div className="stat-value mono">{stats.projectsCount || 0}</div>
              <div className="stat-label">Projects</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon"><Layers size={20} /></div>
            <div>
              <div className="stat-value mono">{stats.servicesCount || 0}</div>
              <div className="stat-label">Services</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
              <AlertTriangle size={20} />
            </div>
            <div>
              <div className="stat-value mono">{(stats.disputedCount || 0) + (stats.openReportsCount || 0)}</div>
              <div className="stat-label">Disputes &amp; Reports</div>
            </div>
          </div>
        </div>

        <div className="tabs">
          {[
            ['overview', 'Audit Logs'],
            ['users', `Users (${users.length})`],
            ['categories', `Categories (${categories.length})`],
            ['services', `Services (${services.length})`],
            ['disputes', `Disputes (${disputes.length})`],
            ['reports', `Reports (${reports.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`tab-btn ${tab === key ? 'active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log._id}>
                      <td>{formatDate(log.createdAt)}</td>
                      <td>{log.actorId?.name || 'System'} ({log.actorRole})</td>
                      <td className="mono">{log.action}</td>
                      <td>{log.entityType}</td>
                      <td>{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Verified</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                      <td>{u.isVerified ? 'Verified' : 'Standard'}</td>
                      <td>
                        <span className={`badge ${u.isSuspended ? 'badge-danger' : 'badge-success'}`}>
                          {u.isSuspended ? 'Suspended' : 'Active'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleToggleUser(u, 'isVerified')}
                          >
                            {u.isVerified ? 'Unverify' : 'Verify'}
                          </button>
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => handleToggleUser(u, 'isSuspended')}
                            >
                              {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'categories' && (
          <div className="grid-3" style={{ alignItems: 'start' }}>
            <form className="card" onSubmit={handleCreateCategory}>
              <h3 style={{ marginTop: 0 }}>Add New Category</h3>
              <div className="form-group">
                <label className="form-label">Category Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Domain Group</label>
                <input
                  type="text"
                  className="form-control"
                  value={catGroup}
                  onChange={(e) => setCatGroup(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Subdomains (comma separated)</label>
                <input
                  type="text"
                  className="form-control"
                  value={catSubdomains}
                  onChange={(e) => setCatSubdomains(e.target.value)}
                  placeholder="e.g. Frontend, Backend, API Design"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Suggested Skills (comma separated)</label>
                <input
                  type="text"
                  className="form-control"
                  value={catSkills}
                  onChange={(e) => setCatSkills(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary">Create Category</button>
            </form>

            <div className="card span-2-desktop" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Group</th>
                      <th>Subdomains</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c._id}>
                        <td>
                          <strong>{c.name}</strong>
                          <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--slate-500)' }}>{c.slug}</div>
                        </td>
                        <td>{c.group}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {(c.subdomains || []).slice(0, 3).map((s) => (
                              <span key={s.slug || s.name} className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                                {s.name}
                              </span>
                            ))}
                            {(c.subdomains || []).length > 3 && (
                              <span style={{ fontSize: '0.72rem', color: 'var(--slate-500)' }}>+{c.subdomains.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setEditingCat(c);
                                setEditSubdomainsText((c.subdomains || []).map((s) => s.name).join(', '));
                              }}
                            >
                              Edit Subdomains
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={async () => {
                                await adminAPI.deleteCategory(c._id);
                                showToast('Category deactivated.', 'info');
                                loadAll();
                              }}
                            >
                              Deactivate
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {editingCat && (
                <form
                  onSubmit={handleSaveSubdomains}
                  style={{ padding: 18, borderTop: '1px solid var(--border)', background: 'var(--canvas)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>Edit Subdomains for {editingCat.name}</strong>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingCat(null)}>
                      Cancel
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="form-control"
                      style={{ flex: 1, minWidth: 240 }}
                      value={editSubdomainsText}
                      onChange={(e) => setEditSubdomainsText(e.target.value)}
                      placeholder="Comma-separated subdomains..."
                    />
                    <button type="submit" className="btn btn-primary btn-sm">
                      Save Subdomains
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {tab === 'services' && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Freelancer</th>
                    <th>Status</th>
                    <th>Moderate</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s._id}>
                      <td><strong>{s.title}</strong></td>
                      <td>{s.category}</td>
                      <td>{s.freelancerId?.name}</td>
                      <td><span className={getStatusBadgeClass(s.status)}>{s.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleModerateService(s._id, 'published')}>Publish</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleModerateService(s._id, 'paused')}>Pause</button>
                          <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => handleModerateService(s._id, 'removed')}>Remove</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'disputes' && (
          <div style={{ display: 'grid', gap: 14 }}>
            {disputes.length === 0 ? (
              <div className="card">No open project disputes.</div>
            ) : (
              disputes.map((d) => (
                <div key={d._id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <strong>{d.title}</strong>
                      <div style={{ fontSize: '0.84rem', color: 'var(--slate-600)' }}>
                        Client: {d.clientId?.name} &bull; Freelancer: {d.assignedFreelancerId?.name}
                      </div>
                      <p style={{ margin: '8px 0 0', fontSize: '0.9rem' }}>
                        <strong>Dispute Reason:</strong> {d.dispute?.reason}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleResolveDispute(d._id, 'In Progress')}>Resume Work</button>
                      <button type="button" className="btn btn-success btn-sm" onClick={() => handleResolveDispute(d._id, 'Completed')}>Mark Completed</button>
                      <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => handleResolveDispute(d._id, 'Cancelled')}>Cancel Project</button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'reports' && (
          <div style={{ display: 'grid', gap: 14 }}>
            {reports.length === 0 ? (
              <div className="card">No safety reports filed.</div>
            ) : (
              reports.map((r) => (
                <div key={r._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Shield size={15} color="var(--danger)" />
                      <strong style={{ textTransform: 'capitalize' }}>{r.targetType} Report</strong>
                      <span className="badge badge-warning">{r.status}</span>
                    </div>
                    <p style={{ margin: '6px 0 2px', fontSize: '0.9rem' }}>{r.reason}</p>
                    <div style={{ fontSize: '0.78rem', color: 'var(--slate-500)' }}>
                      Reported by {r.reporterId?.name || 'User'} on {formatDate(r.createdAt)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleUpdateReport(r._id, 'reviewed')}>Reviewed</button>
                    <button type="button" className="btn btn-success btn-sm" onClick={() => handleUpdateReport(r._id, 'resolved')}>Resolve</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleUpdateReport(r._id, 'dismissed')}>Dismiss</button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
