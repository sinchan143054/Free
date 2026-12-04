import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, Check, Columns, Edit3, FileText, MessageSquare, Star, X } from 'lucide-react';
import { messageAPI, projectAPI, proposalAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
  getInitials,
  getStatusBadgeClass,
} from '../utils/formatters';

export default function ProposalsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [proposals, setProposals] = useState([]);
  const [clientProjects, setClientProjects] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [projectFilter, setProjectFilter] = useState(searchParams.get('projectId') || '');
  const [busyId, setBusyId] = useState('');

  // Compare modal
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Freelancer edit modal
  const [editingProposal, setEditingProposal] = useState(null);
  const [editBudget, setEditBudget] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editLetter, setEditLetter] = useState('');

  const isClient = user?.role === 'client';

  const loadProposals = useCallback(async () => {
    setLoading(true);
    try {
      if (isClient) {
        const [propRes, projRes] = await Promise.all([
          proposalAPI.getReceived({
            projectId: projectFilter || undefined,
            status: statusFilter,
            shortlisted: shortlistedOnly ? 'true' : undefined,
          }),
          projectAPI.list({ mine: 'true', limit: 50 }),
        ]);
        setProposals(propRes.data.proposals || []);
        setClientProjects(projRes.data.projects || []);
      } else {
        const { data } = await proposalAPI.getSent({ status: statusFilter });
        setProposals(data.proposals || []);
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isClient, projectFilter, statusFilter, shortlistedOnly, showToast]);

  useEffect(() => {
    loadProposals();
  }, [loadProposals]);

  const handleToggleShortlist = async (proposalId) => {
    setBusyId(proposalId);
    try {
      const { data } = await proposalAPI.toggleShortlist(proposalId);
      showToast(data.message, 'info');
      await loadProposals();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleStartChat = async (p) => {
    try {
      const { data } = await messageAPI.startConversation({
        recipientId: p.freelancerId._id,
        projectId: p.projectId._id,
      });
      navigate(`/messages?conversationId=${data.conversation._id}`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleStatusDecision = async (proposalId, status) => {
    const label = status === 'accepted' ? 'accept this proposal and hire the freelancer' : 'reject this proposal';
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;

    setBusyId(proposalId);
    try {
      await proposalAPI.updateStatus(proposalId, status);
      showToast(
        status === 'accepted'
          ? 'Proposal accepted! The project is now assigned.'
          : 'Proposal rejected.',
        status === 'accepted' ? 'success' : 'info'
      );
      await loadProposals();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleWithdraw = async (proposalId) => {
    if (!window.confirm('Withdraw this pending proposal?')) return;
    setBusyId(proposalId);
    try {
      await proposalAPI.withdraw(proposalId);
      showToast('Proposal withdrawn.', 'info');
      await loadProposals();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyId('');
    }
  };

  const openEditModal = (p) => {
    setEditingProposal(p);
    setEditBudget(String(p.proposedBudget));
    setEditDuration(p.estimatedDuration);
    setEditLetter(p.coverLetter);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingProposal) return;
    setBusyId(editingProposal._id);
    try {
      await proposalAPI.update(editingProposal._id, {
        proposedBudget: Number(editBudget),
        estimatedDuration: editDuration.trim(),
        coverLetter: editLetter.trim(),
      });
      showToast('Proposal updated!', 'success');
      setEditingProposal(null);
      await loadProposals();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyId('');
    }
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedProposals = proposals.filter((p) => compareIds.includes(p._id));

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <h1 className="page-title">
              {isClient ? 'Received Proposals' : 'My Submitted Proposals'}
            </h1>
            <p className="page-subtitle">
              {isClient
                ? 'Shortlist candidates, compare bids side-by-side, message applicants, and hire.'
                : 'Track application status, update pending bids, or withdraw proposals.'}
            </p>
          </div>
          {isClient && compareIds.length >= 2 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCompareOpen(true)}>
              <Columns size={15} /> Compare Selected ({compareIds.length})
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="card" style={{ marginBottom: 22, display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {['All', 'pending', 'accepted', 'rejected', ...(isClient ? [] : ['withdrawn'])].map((st) => (
              <button
                key={st}
                type="button"
                className={`tab-btn ${statusFilter === st && !shortlistedOnly ? 'active' : ''}`}
                onClick={() => {
                  setShortlistedOnly(false);
                  setStatusFilter(st);
                }}
              >
                {st === 'All' ? 'All' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
            {isClient && (
              <button
                type="button"
                className={`tab-btn ${shortlistedOnly ? 'active' : ''}`}
                onClick={() => setShortlistedOnly((prev) => !prev)}
              >
                <Bookmark size={13} /> Shortlisted
              </button>
            )}
          </div>

          {isClient && (
            <select
              className="form-control"
              style={{ width: 'auto', minWidth: 240 }}
              value={projectFilter}
              onChange={(e) => {
                const val = e.target.value;
                setProjectFilter(val);
                setSearchParams(val ? { projectId: val } : {});
              }}
              aria-label="Filter by project"
            >
              <option value="">All My Projects</option>
              {clientProjects.map((proj) => (
                <option key={proj._id} value={proj._id}>{proj.title}</option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading proposals..." />
        ) : proposals.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No proposals to display"
            description={
              isClient
                ? 'Incoming proposals from freelancers will appear here once they apply to your projects.'
                : 'Explore open projects and submit a proposal to start winning work.'
            }
            action={
              <Link to={isClient ? '/post-project' : '/projects'} className="btn btn-primary">
                {isClient ? 'Post a Project' : 'Explore Open Projects'}
              </Link>
            }
          />
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {proposals.map((p) => {
              const proj = p.projectId;
              const freelancer = p.freelancerId;
              return (
                <article key={p._id} className="card">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, marginBottom: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        {isClient && (
                          <input
                            type="checkbox"
                            checked={compareIds.includes(p._id)}
                            onChange={() => toggleCompare(p._id)}
                            title="Select to compare"
                            aria-label="Select proposal to compare"
                          />
                        )}
                        <Link to={`/projects/${proj?._id}`} style={{ fontWeight: 700, fontSize: '1.08rem' }}>
                          {proj?.title || 'Project'}
                        </Link>
                        <span className={getStatusBadgeClass(p.status)}>{p.status}</span>
                        {p.isShortlisted && <span className="badge badge-warning">Shortlisted</span>}
                      </div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--slate-500)', marginTop: 4 }}>
                        Submitted {formatDate(p.createdAt)} &bull; Project Budget: {formatCurrency(proj?.budget)}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div className="mono" style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--ink-900)' }}>
                        {formatCurrency(p.proposedBudget)}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                        Delivery: {p.estimatedDuration}
                      </div>
                    </div>
                  </div>

                  {isClient && freelancer && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: 12,
                        borderRadius: 10,
                        background: 'var(--canvas)',
                        marginBottom: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="avatar">{getInitials(freelancer.name)}</div>
                        <div>
                          <Link
                            to={`/freelancers/${freelancer._id}`}
                            style={{ fontWeight: 700, color: 'var(--ink-900)' }}
                          >
                            {freelancer.name}
                          </Link>
                          <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                            {freelancer.title || 'Freelancer'} &bull;{' '}
                            <Star size={12} fill="#f59e0b" color="#f59e0b" style={{ verticalAlign: 'middle' }} />{' '}
                            {p.freelancerStats?.averageRating || 'New'} ({p.freelancerStats?.completedProjects || 0} completed)
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {(p.resumeUrl || freelancer.resume?.url) && (
                          <a
                            href={p.resumeUrl || freelancer.resume?.url}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            <FileText size={14} /> View Resume
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStartChat(p)}
                        >
                          <MessageSquare size={14} /> Message
                        </button>
                        <Link to={`/freelancers/${freelancer._id}`} className="btn btn-secondary btn-sm">
                          View Profile &amp; Portfolio
                        </Link>
                      </div>
                    </div>
                  )}

                  {isClient && (p.supportingDocs?.length > 0 || freelancer?.certifications?.length > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      {(p.supportingDocs || []).map((doc, idx) => (
                        <a key={idx} href={doc.url} target="_blank" rel="noreferrer" className="subdomain-chip">
                          <FileText size={12} /> {doc.name}
                        </a>
                      ))}
                      {(freelancer?.certifications || []).slice(0, 3).map((cert, idx) => (
                        <span key={idx} className="badge badge-info">
                          {cert.title} {cert.issuer ? `(${cert.issuer})` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  <p style={{ margin: '0 0 14px', color: 'var(--slate-600)', whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>
                    {p.coverLetter}
                  </p>

                  {p.proposedMilestones?.length > 0 && (
                    <div style={{ marginBottom: 14, padding: 12, borderRadius: 10, background: 'var(--stone)' }}>
                      <strong style={{ fontSize: '0.82rem' }}>Proposed Milestones:</strong>
                      <div style={{ display: 'grid', gap: 4, marginTop: 6, fontSize: '0.82rem' }}>
                        {p.proposedMilestones.map((m, i) => (
                          <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{m.title} {m.duration ? `(${m.duration})` : ''}</span>
                            <strong className="mono">{formatCurrency(m.amount)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' }}>
                    {isClient && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === p._id}
                        onClick={() => handleToggleShortlist(p._id)}
                      >
                        <Bookmark size={14} />
                        {p.isShortlisted ? 'Remove Shortlist' : 'Shortlist'}
                      </button>
                    )}

                    {isClient && p.status === 'pending' && proj?.status === 'Open' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={busyId === p._id}
                          onClick={() => handleStatusDecision(p._id, 'rejected')}
                        >
                          <X size={15} /> Reject
                        </button>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={busyId === p._id}
                          onClick={() => handleStatusDecision(p._id, 'accepted')}
                        >
                          <Check size={15} />
                          {busyId === p._id ? 'Hiring...' : 'Accept & Hire'}
                        </button>
                      </>
                    )}

                    {!isClient && p.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === p._id}
                          onClick={() => openEditModal(p)}
                        >
                          <Edit3 size={14} /> Edit Proposal
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={busyId === p._id}
                          onClick={() => handleWithdraw(p._id)}
                        >
                          Withdraw
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Compare Modal */}
        {compareOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card" style={{ maxWidth: 860 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Compare Freelancer Proposals</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCompareOpen(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className={`grid-${comparedProposals.length === 2 ? '2' : '3'}`} style={{ gap: 14 }}>
                {comparedProposals.map((cp) => (
                  <div key={cp._id} className="card-stone" style={{ padding: 14 }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{cp.freelancerId?.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginBottom: 10 }}>
                      {cp.freelancerId?.title || 'Freelancer'}
                    </div>
                    <div style={{ display: 'grid', gap: 6, fontSize: '0.84rem' }}>
                      <div><strong>Bid:</strong> <span className="mono">{formatCurrency(cp.proposedBudget)}</span></div>
                      <div><strong>Delivery:</strong> {cp.estimatedDuration}</div>
                      <div><strong>Rating:</strong> {cp.freelancerStats?.averageRating || 'New'}★</div>
                      <div><strong>Completed:</strong> {cp.freelancerStats?.completedProjects || 0} projects</div>
                      <div><strong>Skills:</strong> {(cp.freelancerId?.skills || []).slice(0, 5).join(', ')}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Edit Proposal Modal */}
        {editingProposal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <h3 style={{ marginTop: 0 }}>Edit Pending Proposal</h3>
              <form onSubmit={handleSaveEdit}>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Proposed Budget ($)</label>
                    <input
                      type="number"
                      min="10"
                      className="form-control"
                      value={editBudget}
                      onChange={(e) => setEditBudget(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Estimated Duration</label>
                    <input
                      type="text"
                      className="form-control"
                      value={editDuration}
                      onChange={(e) => setEditDuration(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Cover Letter</label>
                  <textarea
                    className="form-control"
                    rows={5}
                    value={editLetter}
                    onChange={(e) => setEditLetter(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditingProposal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={Boolean(busyId)}>
                    Save Proposal
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
