import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Edit3,
  FileCheck2,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { assistantAPI, messageAPI, paymentAPI, projectAPI, proposalAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingState';
import FreelancerCard from '../components/FreelancerCard';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
  getInitials,
  getStatusBadgeClass,
} from '../utils/formatters';

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState(null);
  const [myProposal, setMyProposal] = useState(null);
  const [suggestedFreelancers, setSuggestedFreelancers] = useState([]);
  const [error, setError] = useState('');

  // Proposal form
  const [coverLetter, setCoverLetter] = useState('');
  const [proposedBudget, setProposedBudget] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [proposedMilestones, setProposedMilestones] = useState([]);
  const [resumeUrl, setResumeUrl] = useState(user?.resume?.url || '');
  const [resumeName, setResumeName] = useState(user?.resume?.originalName || '');
  const [supportingDocs, setSupportingDocs] = useState([]);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [templateDrafting, setTemplateDrafting] = useState(false);
  const [templateStyle, setTemplateStyle] = useState('structured');

  // Milestone submission / review / dispute state
  const [milestoneInputs, setMilestoneInputs] = useState({});
  const [busyAction, setBusyAction] = useState('');
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await projectAPI.getById(id);
      setProject(data.project);
      setMyProposal(data.myProposal || null);
      setSuggestedFreelancers(data.suggestedFreelancers || []);
      if (data.project?.budget && !proposedBudget) {
        setProposedBudget(String(data.project.budget));
      }
      if (data.project?.duration && !estimatedDuration) {
        setEstimatedDuration(data.project.duration);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Project not found.'));
    } finally {
      setLoading(false);
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleProposalTemplate = async () => {
    setTemplateDrafting(true);
    try {
      const { data } = await assistantAPI.improveProposal({
        projectTitle: project.title,
        projectDescription: project.description,
        requiredSkills: project.requiredSkills,
        proposedBudget: proposedBudget ? Number(proposedBudget) : null,
        estimatedDuration: estimatedDuration.trim(),
        roughDraft: coverLetter,
        templateStyle,
      });
      setCoverLetter(data.coverLetter || '');
      showToast('Proposal draft generated! Customize before submitting.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setTemplateDrafting(false);
    }
  };

  const handleProposalResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('resume', file);
    setUploadingResume(true);
    try {
      const { data } = await userAPI.uploadResume(formData);
      setResumeUrl(data.resume?.url || '');
      setResumeName(data.resume?.originalName || file.name);
      showToast('Resume uploaded and attached!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleProposalDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploadingDoc(true);
    try {
      const { data } = await userAPI.uploadDocument(formData);
      if (data.file) {
        setSupportingDocs((prev) => [...prev, data.file]);
        showToast('Supporting document attached!', 'success');
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmitProposal = async (e) => {
    e.preventDefault();
    if (coverLetter.trim().length < 20) {
      showToast('Cover letter must be at least 20 characters.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await proposalAPI.submit({
        projectId: project._id,
        coverLetter: coverLetter.trim(),
        proposedBudget: Number(proposedBudget),
        estimatedDuration: estimatedDuration.trim(),
        resumeUrl: resumeUrl || user?.resume?.url || '',
        resumeName: resumeName || user?.resume?.originalName || '',
        supportingDocs,
        proposedMilestones: proposedMilestones
          .filter((m) => m.title.trim() && Number(m.amount) >= 1)
          .map((m) => ({ ...m, amount: Number(m.amount) })),
      });
      setMyProposal(data.proposal);
      showToast('Proposal submitted successfully!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmContract = async () => {
    setBusyAction('confirm');
    try {
      await projectAPI.confirmContract(project._id);
      showToast('Contract terms and milestones confirmed!', 'success');
      await loadDetails();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleSubmitMilestone = async (milestoneId) => {
    const input = milestoneInputs[milestoneId] || {};
    setBusyAction(milestoneId);
    try {
      await projectAPI.submitMilestone(project._id, milestoneId, {
        deliverableNote: input.note || 'Milestone deliverable submitted.',
        deliverableUrl: input.url || '',
      });
      showToast('Milestone deliverable submitted for client review!', 'success');
      await loadDetails();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleReviewMilestone = async (milestoneId, decision) => {
    const feedback =
      decision === 'revision_requested'
        ? window.prompt('Describe what revisions are needed:', 'Please refine and resubmit.')
        : '';
    if (decision === 'revision_requested' && feedback === null) return;

    setBusyAction(milestoneId);
    try {
      await projectAPI.reviewMilestone(project._id, milestoneId, {
        decision,
        feedback: feedback || '',
      });
      showToast(
        decision === 'approved' ? 'Milestone approved!' : 'Revision feedback sent to freelancer.',
        decision === 'approved' ? 'success' : 'info'
      );
      await loadDetails();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleCreatePaymentIntent = async (milestoneId = null) => {
    setBusyAction(milestoneId || 'pay');
    try {
      const { data } = await paymentAPI.createIntent({
        projectId: project._id,
        milestoneId,
        idempotencyKey: `proj-${project._id}-${milestoneId || 'full'}-${Date.now()}`,
      });
      showToast(`Invoice ${data.transaction.invoiceNumber} created in Payments Ledger.`, 'success');
      navigate('/payments');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleOpenDispute = async (e) => {
    e.preventDefault();
    if (disputeReason.trim().length < 10) {
      showToast('Please describe the dispute reason (min 10 characters).', 'error');
      return;
    }
    setBusyAction('dispute');
    try {
      await projectAPI.openDispute(project._id, disputeReason.trim());
      showToast('Dispute opened and logged for admin review.', 'info');
      setDisputeOpen(false);
      setDisputeReason('');
      await loadDetails();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleMessageCounterparty = async (recipientId) => {
    try {
      const { data } = await messageAPI.startConversation({
        recipientId,
        projectId: project._id,
      });
      navigate(`/messages?conversationId=${data.conversation._id}`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleInviteFreelancer = async (freelancer) => {
    try {
      const { data } = await projectAPI.invite(project._id, {
        freelancerId: freelancer._id,
        note: `Invited to "${project.title}"`,
      });
      showToast(data.message, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this project permanently?')) return;
    try {
      await projectAPI.remove(project._id);
      showToast('Project deleted.', 'info');
      navigate('/my-projects');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading project details..." />;
  if (error || !project) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="alert alert-error">{error || 'Project not found.'}</div>
          <Link to="/projects" className="btn btn-secondary">Back to Projects</Link>
        </div>
      </section>
    );
  }

  const isOwner = user && project.clientId?._id === user._id;
  const isAssignedFreelancer = user && project.assignedFreelancerId?._id === user._id;
  const canApply =
    isAuthenticated &&
    user.role === 'freelancer' &&
    project.status === 'Open' &&
    !myProposal;

  const counterpartyId = isOwner ? project.assignedFreelancerId?._id : project.clientId?._id;

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-accent">{project.category}</span>
              {project.subdomain && <span className="badge badge-info">{project.subdomain}</span>}
              <span className={getStatusBadgeClass(project.status)}>{project.status}</span>
              <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                {project.paymentModel || 'fixed'} &bull; {project.experienceLevel || 'intermediate'}
              </span>
              {project.workArrangement && (
                <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                  {project.workArrangement === 'onsite' ? 'On-site' : project.workArrangement}
                </span>
              )}
              {project.isDemo && <span className="demo-badge">Demo Listing</span>}
            </div>
            <h1 className="page-title">{project.title}</h1>
            <p className="page-subtitle" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span>Posted on {formatDate(project.createdAt)}</span>
              <span className="location-pill">
                <MapPin size={14} color="var(--accent)" />
                {project.location || 'Remote (Pan-India)'}
              </span>
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {isOwner && (
              <>
                <Link to={`/proposals?projectId=${project._id}`} className="btn btn-primary btn-sm">
                  <Users size={15} /> View Proposals ({project.proposalCount ?? 0})
                </Link>
                {['Draft', 'Open'].includes(project.status) && (
                  <>
                    <Link to={`/projects/${project._id}/edit`} className="btn btn-secondary btn-sm">
                      <Edit3 size={15} /> Edit
                    </Link>
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleDelete}>
                      <Trash2 size={15} /> Delete
                    </button>
                  </>
                )}
              </>
            )}
            {(isOwner || isAssignedFreelancer) && counterpartyId && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleMessageCounterparty(counterpartyId)}
              >
                <MessageSquare size={15} /> Message
              </button>
            )}
            {(isOwner || isAssignedFreelancer) &&
              ['Assigned', 'Contract Confirmed', 'In Progress', 'Milestone Submitted', 'Submitted for Review', 'Revision Requested'].includes(
                project.status
              ) && (
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => setDisputeOpen(true)}
                >
                  <AlertTriangle size={14} /> Open Dispute
                </button>
              )}
          </div>
        </div>

        <div className="grid-3" style={{ alignItems: 'start' }}>
          {/* Main column */}
          <div className="span-2-desktop" style={{ display: 'grid', gap: 22 }}>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Project Overview &amp; Requirements</h3>
              <p style={{ whiteSpace: 'pre-wrap', color: 'var(--slate-600)', margin: '0 0 18px' }}>
                {project.description}
              </p>

              <h4 style={{ margin: '0 0 10px', fontSize: '0.95rem' }}>Required Skills</h4>
              <div className="skill-list" style={{ marginBottom: project.attachments?.length ? 16 : 0 }}>
                {(project.requiredSkills || []).map((skill) => (
                  <span key={skill} className="skill-chip">{skill}</span>
                ))}
              </div>

              {project.attachments?.length > 0 && (
                <div>
                  <h4 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>Attachments &amp; Briefs</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {project.attachments.map((att, i) => (
                      <a
                        key={i}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        📎 {att.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Assigned Freelancer, Contract & Progress */}
            {project.assignedFreelancerId && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="avatar">{getInitials(project.assignedFreelancerId.name)}</div>
                    <div>
                      <Link to={`/freelancers/${project.assignedFreelancerId._id}`} style={{ fontWeight: 700 }}>
                        {project.assignedFreelancerId.name}
                      </Link>
                      <div style={{ fontSize: '0.84rem', color: 'var(--slate-600)' }}>
                        {project.assignedFreelancerId.title || 'Assigned Freelancer'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {isOwner && project.status === 'Assigned' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyAction === 'confirm'}
                        onClick={handleConfirmContract}
                      >
                        <FileCheck2 size={14} /> Confirm Contract Terms
                      </button>
                    )}
                    {isOwner && !project.milestones?.length && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyAction === 'pay'}
                        onClick={() => handleCreatePaymentIntent(null)}
                      >
                        <CreditCard size={14} /> Create Payment Intent
                      </button>
                    )}
                    <Link to="/my-projects" className="btn btn-secondary btn-sm">
                      Manage Status
                    </Link>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: 6 }}>
                  <span>Completion Progress</span>
                  <strong>{project.progressPercent ?? 0}%</strong>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${project.progressPercent ?? 0}%` }} />
                </div>
                {project.progressNote && (
                  <p style={{ margin: '10px 0 0', fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                    Latest update: {project.progressNote}
                  </p>
                )}
              </div>
            )}

            {/* Milestones Workspace */}
            {project.milestones?.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Project Milestones ({project.milestones.length})</h3>
                <div style={{ display: 'grid', gap: 14 }}>
                  {project.milestones.map((m, idx) => {
                    const input = milestoneInputs[m._id] || { note: '', url: '' };
                    return (
                      <div key={m._id} className="card-stone" style={{ padding: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                          <div>
                            <strong>#{idx + 1} {m.title}</strong>
                            <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                              {m.description || 'Milestone deliverable'} {m.dueDate ? `• Due ${formatDate(m.dueDate)}` : ''}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong className="mono">{formatCurrency(m.amount)}</strong>
                            <span className="badge badge-accent" style={{ textTransform: 'capitalize' }}>
                              {m.status.replace('_', ' ')}
                            </span>
                          </div>
                        </div>

                        {m.deliverableNote && (
                          <div style={{ marginTop: 10, padding: 10, background: 'var(--surface)', borderRadius: 8, fontSize: '0.85rem' }}>
                            <strong>Deliverable:</strong> {m.deliverableNote}
                            {m.deliverableUrl && (
                              <div>
                                <a href={m.deliverableUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                                  Open Deliverable Link &rarr;
                                </a>
                              </div>
                            )}
                          </div>
                        )}

                        {m.revisionFeedback && (
                          <div className="alert alert-error" style={{ marginTop: 10, marginBottom: 0, fontSize: '0.83rem' }}>
                            Revision feedback: {m.revisionFeedback}
                          </div>
                        )}

                        {/* Freelancer Submit Milestone */}
                        {isAssignedFreelancer &&
                          ['pending', 'in_progress', 'revision_requested'].includes(m.status) &&
                          ['Assigned', 'Contract Confirmed', 'In Progress', 'Milestone Submitted', 'Revision Requested'].includes(project.status) && (
                            <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                              <div className="grid-2" style={{ gap: 8 }}>
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Deliverable summary note..."
                                  value={input.note}
                                  onChange={(e) =>
                                    setMilestoneInputs((prev) => ({
                                      ...prev,
                                      [m._id]: { ...input, note: e.target.value },
                                    }))
                                  }
                                />
                                <input
                                  type="url"
                                  className="form-control"
                                  placeholder="Deliverable URL (GitHub, Figma, Drive)..."
                                  value={input.url}
                                  onChange={(e) =>
                                    setMilestoneInputs((prev) => ({
                                      ...prev,
                                      [m._id]: { ...input, url: e.target.value },
                                    }))
                                  }
                                />
                              </div>
                              <div>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busyAction === m._id}
                                  onClick={() => handleSubmitMilestone(m._id)}
                                >
                                  Submit Milestone Deliverable
                                </button>
                              </div>
                            </div>
                          )}

                        {/* Client Review & Payment Intent */}
                        {isOwner && (
                          <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {m.status === 'submitted' && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-success btn-sm"
                                  disabled={busyAction === m._id}
                                  onClick={() => handleReviewMilestone(m._id, 'approved')}
                                >
                                  Approve Milestone
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger-outline btn-sm"
                                  disabled={busyAction === m._id}
                                  onClick={() => handleReviewMilestone(m._id, 'revision_requested')}
                                >
                                  Request Revision
                                </button>
                              </>
                            )}
                            {project.assignedFreelancerId && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={busyAction === m._id}
                                onClick={() => handleCreatePaymentIntent(m._id)}
                              >
                                <CreditCard size={13} /> Payment Intent ({formatCurrency(m.amount)})
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Freelancer Proposal Form or Status */}
            {user?.role === 'freelancer' && myProposal && (
              <div className="card" style={{ borderLeft: '4px solid var(--accent)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={18} color="var(--accent)" />
                    Your Submitted Proposal
                  </h3>
                  <span className={getStatusBadgeClass(myProposal.status)}>{myProposal.status}</span>
                </div>
                <p style={{ color: 'var(--slate-600)', fontSize: '0.92rem', whiteSpace: 'pre-wrap' }}>
                  {myProposal.coverLetter}
                </p>
                <div style={{ display: 'flex', gap: 18, fontSize: '0.86rem', color: 'var(--slate-600)' }}>
                  <span>Proposed Budget: <strong>{formatCurrency(myProposal.proposedBudget)}</strong></span>
                  <span>Delivery: <strong>{myProposal.estimatedDuration}</strong></span>
                </div>
                <div style={{ marginTop: 12 }}>
                  <Link to="/proposals" className="btn btn-secondary btn-sm">
                    Manage in Proposals
                  </Link>
                </div>
              </div>
            )}

            {canApply && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                  <h3 style={{ margin: 0 }}>Submit a Proposal</h3>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      className="form-control"
                      style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
                      value={templateStyle}
                      onChange={(e) => setTemplateStyle(e.target.value)}
                      aria-label="Proposal template style"
                    >
                      <option value="structured">Structured Template</option>
                      <option value="concise">Concise Template</option>
                      <option value="technical">Technical Plan Template</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleProposalTemplate}
                      disabled={templateDrafting}
                    >
                      <Sparkles size={14} color="var(--accent)" />
                      {templateDrafting ? 'Drafting...' : 'Improve with Assistant'}
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSubmitProposal}>
                  <div className="grid-2" style={{ gap: 14 }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="prop-budget">Proposed Budget (INR &#8377;)</label>
                      <input
                        id="prop-budget"
                        type="number"
                        min="10"
                        className="form-control"
                        value={proposedBudget}
                        onChange={(e) => setProposedBudget(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="prop-duration">Estimated Delivery Time</label>
                      <input
                        id="prop-duration"
                        type="text"
                        className="form-control"
                        value={estimatedDuration}
                        onChange={(e) => setEstimatedDuration(e.target.value)}
                        placeholder="e.g. 2 weeks"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="prop-letter">Cover Letter</label>
                    <textarea
                      id="prop-letter"
                      className="form-control"
                      rows={5}
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Explain your relevant experience, approach, and milestone plan..."
                      required
                    />
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <label className="form-label" style={{ marginBottom: 0 }}>Proposed Milestones (Optional)</label>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setProposedMilestones((prev) => [...prev, { title: '', amount: '', duration: '' }])
                        }
                      >
                        <Plus size={13} /> Add Milestone
                      </button>
                    </div>
                    {proposedMilestones.map((pm, idx) => (
                      <div key={idx} className="grid-3" style={{ gap: 8, marginBottom: 8 }}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Milestone title"
                          value={pm.title}
                          onChange={(e) =>
                            setProposedMilestones((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                            )
                          }
                        />
                        <input
                          type="number"
                          min="1"
                          className="form-control"
                          placeholder="Amount (₹)"
                          value={pm.amount}
                          onChange={(e) =>
                            setProposedMilestones((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, amount: e.target.value } : item))
                            )
                          }
                        />
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Duration (e.g. 1 wk)"
                            value={pm.duration}
                            onChange={(e) =>
                              setProposedMilestones((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, duration: e.target.value } : item))
                              )
                            }
                          />
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() =>
                              setProposedMilestones((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="prop-resume">Attach Resume (PDF, DOC, DOCX)</label>
                      <input
                        id="prop-resume"
                        type="file"
                        accept=".pdf,.doc,.docx"
                        className="form-control"
                        onChange={handleProposalResumeUpload}
                        disabled={uploadingResume}
                      />
                      {(resumeName || user?.resume?.originalName) && (
                        <div className="form-hint" style={{ color: 'var(--teal)' }}>
                          Attached: <strong>{resumeName || user?.resume?.originalName}</strong>
                        </div>
                      )}
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" htmlFor="prop-docs">Supporting Document (Optional)</label>
                      <input
                        id="prop-docs"
                        type="file"
                        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip"
                        className="form-control"
                        onChange={handleProposalDocUpload}
                        disabled={uploadingDoc}
                      />
                      {supportingDocs.length > 0 && (
                        <div className="form-hint">
                          {supportingDocs.map((d, i) => (
                            <span key={i} className="badge badge-info" style={{ marginRight: 4 }}>{d.name}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={submitting || uploadingResume || uploadingDoc}>
                    {submitting ? 'Submitting Proposal...' : 'Submit Proposal'}
                  </button>
                </form>
              </div>
            )}

            {!isAuthenticated && project.status === 'Open' && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Want to work on this project?</h3>
                <p style={{ color: 'var(--slate-600)', marginTop: 0 }}>
                  Sign in as a Freelancer to submit your proposal and budget estimate.
                </p>
                <Link
                  to="/login"
                  state={{ from: { pathname: `/projects/${project._id}` } }}
                  className="btn btn-primary"
                >
                  Sign In to Apply
                </Link>
              </div>
            )}

            {/* Audit Trail */}
            {project.auditTrail?.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Project Audit Trail</h3>
                <div className="timeline-list">
                  {project.auditTrail.map((entry, idx) => (
                    <div key={idx} className="timeline-item">
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                        {entry.action.replace(/_/g, ' ').toUpperCase()}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>{entry.note}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--slate-400)' }}>
                        {entry.actorRole} &bull; {formatDate(entry.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div style={{ display: 'grid', gap: 20 }}>
            <div className="card">
              <h3 style={{ marginTop: 0, fontSize: '1.05rem' }}>Project Summary</h3>
              <div style={{ display: 'grid', gap: 12, fontSize: '0.92rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--slate-600)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <DollarSign size={16} color="var(--teal)" /> Budget
                  </span>
                  <strong className="mono">{formatCurrency(project.budget)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--slate-600)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={16} /> Duration
                  </span>
                  <strong>{project.duration}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--slate-600)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Calendar size={16} /> Deadline
                  </span>
                  <strong>{formatDate(project.deadline)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--slate-600)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Users size={16} /> Proposals
                  </span>
                  <strong>{project.proposalCount ?? 0}</strong>
                </div>
              </div>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0, fontSize: '1.05rem' }}>About the Client</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <div className="avatar">{getInitials(project.clientId?.name)}</div>
                <div>
                  <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                    {project.clientId?.companyName || project.clientId?.name}
                    {project.clientId?.isVerified && <ShieldCheck size={14} color="var(--teal)" />}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                    {project.clientId?.name} {project.clientId?.title ? `• ${project.clientId.title}` : ''}
                  </div>
                </div>
              </div>
              {project.clientId?.location && (
                <div style={{ fontSize: '0.84rem', color: 'var(--slate-600)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={14} /> {project.clientId.location}
                </div>
              )}
              {project.clientId?.bio && (
                <p style={{ margin: '10px 0 0', fontSize: '0.86rem', color: 'var(--slate-600)' }}>
                  {project.clientId.bio}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Skill-Matched Freelancers for Project Owner */}
        {isOwner && project.status === 'Open' && suggestedFreelancers.length > 0 && (
          <div style={{ marginTop: 36 }}>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={20} color="var(--accent)" />
                  Skill-Matched Freelancers for This Project
                </h2>
                <p className="page-subtitle">
                  Ranked transparently by required skills (55%), category specialization (15%), experience level (10%), rating (10%), and completed projects (10%).
                </p>
              </div>
            </div>

            <div className="grid-3">
              {suggestedFreelancers.map((match) => (
                <FreelancerCard
                  key={match.freelancer._id}
                  freelancer={match.freelancer}
                  matchScore={match.matchScore}
                  matchedSkills={match.matchedSkills}
                  matchReason={match.explanation}
                  onInvite={handleInviteFreelancer}
                />
              ))}
            </div>
          </div>
        )}

        {disputeOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <h3 style={{ marginTop: 0 }}>Open Project Dispute</h3>
              <form onSubmit={handleOpenDispute}>
                <div className="form-group">
                  <label className="form-label">Dispute Reason &amp; Context</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Explain the issue clearly so an administrator can review and mediate..."
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDisputeOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger" disabled={busyAction === 'dispute'}>
                    Submit Dispute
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
