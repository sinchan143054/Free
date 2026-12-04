import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Edit3, FolderKanban, Plus, Star, Trash2 } from 'lucide-react';
import { projectAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PROJECT_STATUSES } from '../utils/constants';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import ReviewModal from '../components/ReviewModal';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
  getStatusBadgeClass,
} from '../utils/formatters';

export default function MyProjectsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isClient = user?.role === 'client';

  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [activeStatus, setActiveStatus] = useState('All');
  const [busyId, setBusyId] = useState('');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [progressDrafts, setProgressDrafts] = useState({});

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await projectAPI.list({
        ...(isClient ? { mine: 'true' } : { assignedToMe: 'true' }),
        limit: 50,
      });
      const list = data.projects || [];
      setProjects(list);

      const drafts = {};
      for (const p of list) {
        drafts[p._id] = {
          progressPercent: p.progressPercent ?? 0,
          progressNote: p.progressNote || '',
        };
      }
      setProgressDrafts(drafts);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isClient, showToast]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleUpdateProject = async (projectId, payload, successMsg) => {
    setBusyId(projectId);
    try {
      await projectAPI.update(projectId, payload);
      showToast(successMsg, 'success');
      await loadProjects();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (projectId) => {
    if (!window.confirm('Delete this project permanently?')) return;
    setBusyId(projectId);
    try {
      await projectAPI.remove(projectId);
      showToast('Project deleted.', 'info');
      await loadProjects();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyId('');
    }
  };

  const filtered =
    activeStatus === 'All'
      ? projects
      : projects.filter((p) => p.status === activeStatus);

  const countByStatus = (st) =>
    st === 'All' ? projects.length : projects.filter((p) => p.status === st).length;

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Projects</h1>
            <p className="page-subtitle">
              {isClient
                ? 'Monitor project stages from Open to Completed and review delivered work.'
                : 'Update milestone progress on assigned projects and submit work for client review.'}
            </p>
          </div>
          {isClient && (
            <Link to="/post-project" className="btn btn-primary">
              <Plus size={16} />
              Post New Project
            </Link>
          )}
        </div>

        <div className="tabs">
          {['All', ...PROJECT_STATUSES].map((status) => (
            <button
              key={status}
              type="button"
              className={`tab-btn ${activeStatus === status ? 'active' : ''}`}
              onClick={() => setActiveStatus(status)}
            >
              {status} ({countByStatus(status)})
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your projects..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title={`No ${activeStatus === 'All' ? '' : activeStatus + ' '}projects`}
            description={
              isClient
                ? 'Post a project or switch status tabs to inspect your project lifecycle.'
                : 'Once a client accepts your proposal, your assigned project will appear here.'
            }
            action={
              <Link to={isClient ? '/post-project' : '/projects'} className="btn btn-primary">
                {isClient ? 'Post a Project' : 'Browse Open Projects'}
              </Link>
            }
          />
        ) : (
          <div style={{ display: 'grid', gap: 18 }}>
            {filtered.map((proj) => {
              const draft = progressDrafts[proj._id] || {
                progressPercent: proj.progressPercent ?? 0,
                progressNote: proj.progressNote || '',
              };

              return (
                <article key={proj._id} className="card">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                        <span className="badge badge-accent">{proj.category}</span>
                        <span className={getStatusBadgeClass(proj.status)}>{proj.status}</span>
                      </div>
                      <Link to={`/projects/${proj._id}`} style={{ fontWeight: 700, fontSize: '1.12rem' }}>
                        {proj.title}
                      </Link>
                      <div style={{ fontSize: '0.85rem', color: 'var(--slate-600)', marginTop: 4 }}>
                        Budget: <strong>{formatCurrency(proj.budget)}</strong> &bull; Deadline:{' '}
                        {formatDate(proj.deadline)}
                        {proj.assignedFreelancerId && (
                          <>
                            {' '}
                            &bull; Assigned to{' '}
                            <Link
                              to={`/freelancers/${proj.assignedFreelancerId._id}`}
                              style={{ color: 'var(--accent)', fontWeight: 600 }}
                            >
                              {proj.assignedFreelancerId.name}
                            </Link>
                          </>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <Link to={`/projects/${proj._id}`} className="btn btn-secondary btn-sm">
                        Details
                      </Link>

                      {isClient && proj.status === 'Open' && (
                        <>
                          <Link to={`/proposals?projectId=${proj._id}`} className="btn btn-primary btn-sm">
                            Proposals ({proj.proposalCount ?? 0})
                          </Link>
                          <Link to={`/projects/${proj._id}/edit`} className="btn btn-secondary btn-sm">
                            <Edit3 size={14} /> Edit
                          </Link>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            disabled={busyId === proj._id}
                            onClick={() => handleDelete(proj._id)}
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </>
                      )}

                      {isClient &&
                        ['Assigned', 'In Progress', 'Submitted for Review'].includes(proj.status) && (
                          <>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={busyId === proj._id}
                              onClick={() =>
                                handleUpdateProject(
                                  proj._id,
                                  { status: 'Completed' },
                                  'Project marked as Completed!'
                                )
                              }
                            >
                              <CheckCircle2 size={14} />
                              Mark Completed
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={busyId === proj._id}
                              onClick={() =>
                                handleUpdateProject(
                                  proj._id,
                                  { status: 'Cancelled' },
                                  'Project cancelled.'
                                )
                              }
                            >
                              Cancel
                            </button>
                          </>
                        )}

                      {isClient && proj.status === 'Completed' && !proj.review && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setReviewTarget(proj)}
                        >
                          <Star size={14} />
                          Leave Review
                        </button>
                      )}

                      {proj.review && (
                        <span className="badge badge-success">
                          <Star size={12} fill="#059669" /> Reviewed ({proj.review.rating}/5)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Section */}
                  {['Assigned', 'In Progress', 'Submitted for Review', 'Completed'].includes(proj.status) && (
                    <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--slate-100)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 6 }}>
                        <span>Project Progress</span>
                        <strong>{proj.progressPercent ?? 0}%</strong>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${proj.progressPercent ?? 0}%` }} />
                      </div>
                      {proj.progressNote && (
                        <p style={{ margin: '8px 0 0', fontSize: '0.85rem', color: 'var(--slate-600)' }}>
                          Note: {proj.progressNote}
                        </p>
                      )}

                      {!isClient &&
                        ['Assigned', 'In Progress', 'Submitted for Review'].includes(proj.status) && (
                          <div className="grid-3" style={{ gap: 12, marginTop: 14, alignItems: 'end' }}>
                            <div>
                              <label className="form-label">Completion %</label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                className="form-control"
                                value={draft.progressPercent}
                                onChange={(e) =>
                                  setProgressDrafts((prev) => ({
                                    ...prev,
                                    [proj._id]: { ...draft, progressPercent: Number(e.target.value) },
                                  }))
                                }
                              />
                            </div>
                            <div>
                              <label className="form-label">Progress Note</label>
                              <input
                                type="text"
                                className="form-control"
                                value={draft.progressNote}
                                onChange={(e) =>
                                  setProgressDrafts((prev) => ({
                                    ...prev,
                                    [proj._id]: { ...draft, progressNote: e.target.value },
                                  }))
                                }
                                placeholder="What milestone did you finish?"
                              />
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={busyId === proj._id}
                                onClick={() =>
                                  handleUpdateProject(
                                    proj._id,
                                    {
                                      status: 'In Progress',
                                      progressPercent: draft.progressPercent,
                                      progressNote: draft.progressNote,
                                    },
                                    'Progress saved!'
                                  )
                                }
                              >
                                Save Progress
                              </button>
                              {proj.status !== 'Submitted for Review' && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busyId === proj._id}
                                  onClick={() =>
                                    handleUpdateProject(
                                      proj._id,
                                      {
                                        status: 'Submitted for Review',
                                        progressPercent: 100,
                                        progressNote: draft.progressNote || 'Ready for client review.',
                                      },
                                      'Project submitted for client review!'
                                    )
                                  }
                                >
                                  Submit for Review
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {reviewTarget && (
          <ReviewModal
            project={reviewTarget}
            onClose={() => setReviewTarget(null)}
            onSubmitted={() => {
              setReviewTarget(null);
              showToast('Thank you! Your review has been published.', 'success');
              loadProjects();
            }}
          />
        )}
      </div>
    </section>
  );
}
