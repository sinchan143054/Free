import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { assistantAPI, projectAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EXPERIENCE_LEVELS, INDIAN_LOCATIONS, POPULAR_SKILLS, PROJECT_CATEGORIES, PROJECT_CATEGORIES_META, WORK_ARRANGEMENTS } from '../utils/constants';
import { extractErrorMessage } from '../utils/formatters';
import { LoadingSpinner } from '../components/LoadingState';

export default function PostProjectPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [templateGenerating, setTemplateGenerating] = useState(false);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || PROJECT_CATEGORIES[0]);
  const [subdomain, setSubdomain] = useState('');
  const [location, setLocation] = useState('Remote (Pan-India)');
  const [workArrangement, setWorkArrangement] = useState('remote');
  const [requiredSkills, setRequiredSkills] = useState([]);
  const [skillInput, setSkillInput] = useState('');
  const [budget, setBudget] = useState('');
  const [paymentModel, setPaymentModel] = useState('fixed');
  const [experienceLevel, setExperienceLevel] = useState('intermediate');
  const [duration, setDuration] = useState('');
  const [deadline, setDeadline] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [milestones, setMilestones] = useState([]);
  const [attachments, setAttachments] = useState([]);

  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    async function loadProject() {
      try {
        const { data } = await projectAPI.getById(id);
        if (cancelled) return;
        const p = data.project;
        setTitle(p.title || '');
        setDescription(p.description || '');
        setCategory(p.category || PROJECT_CATEGORIES[0]);
        setSubdomain(p.subdomain || '');
        setLocation(p.location || 'Remote (Pan-India)');
        setWorkArrangement(p.workArrangement || 'remote');
        setRequiredSkills(p.requiredSkills || []);
        setBudget(String(p.budget || ''));
        setPaymentModel(p.paymentModel || 'fixed');
        setExperienceLevel(p.experienceLevel || 'intermediate');
        setDuration(p.duration || '');
        setDeadline(p.deadline ? new Date(p.deadline).toISOString().split('T')[0] : '');
        setVisibility(p.visibility || 'public');
        setMilestones(
          (p.milestones || []).map((m) => ({
            title: m.title,
            description: m.description || '',
            amount: String(m.amount),
            dueDate: m.dueDate ? new Date(m.dueDate).toISOString().split('T')[0] : '',
          }))
        );
        setAttachments(p.attachments || []);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadProject();
    return () => {
      cancelled = true;
    };
  }, [id, isEditing]);

  const addSkill = (raw) => {
    const cleaned = String(raw || '').trim();
    if (!cleaned) return;
    if (!requiredSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setRequiredSkills((prev) => [...prev, cleaned]);
    }
    setSkillInput('');
  };

  const removeSkill = (skillToRemove) => {
    setRequiredSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const addMilestone = () => {
    setMilestones((prev) => [...prev, { title: '', description: '', amount: '', dueDate: '' }]);
  };

  const updateMilestone = (idx, field, value) => {
    setMilestones((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const removeMilestone = (idx) => {
    setMilestones((prev) => prev.filter((_, i) => i !== idx));
  };

  const addAttachment = () => {
    setAttachments((prev) => [...prev, { name: '', url: '' }]);
  };

  const updateAttachment = (idx, field, value) => {
    setAttachments((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: value } : a)));
  };

  const removeAttachment = (idx) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAttachmentFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await projectAPI.uploadAttachment(fd);
      if (data?.file) {
        setAttachments((prev) => [...prev, data.file]);
        showToast(`Attached "${data.file.name}"`, 'success');
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setUploadingAttachment(false);
      e.target.value = '';
    }
  };

  const handleTemplateGenerate = async () => {
    if (!title.trim()) {
      setError('Enter a project title first to generate a template description and suggested skills.');
      return;
    }
    setError('');
    setTemplateGenerating(true);
    try {
      const { data } = await assistantAPI.generateProject({
        title: title.trim(),
        category,
        requiredSkills,
        budget: budget ? Number(budget) : null,
        duration: duration.trim(),
        briefNotes: description.trim(),
      });
      if (data.description) setDescription(data.description);
      if (Array.isArray(data.suggestedSkills)) {
        setRequiredSkills((prev) => {
          const merged = [...prev];
          for (const s of data.suggestedSkills) {
            if (!merged.some((m) => m.toLowerCase() === s.toLowerCase())) {
              merged.push(s);
            }
          }
          return merged;
        });
      }
      if (!duration && data.estimatedDuration) {
        setDuration(data.estimatedDuration);
      }
      showToast('Brief and suggested skills generated! Customize before publishing.', 'success');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setTemplateGenerating(false);
    }
  };

  const submitWithStatus = async (targetStatus) => {
    setError('');

    if (title.trim().length < 5) {
      setError('Project title must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 20) {
      setError('Project description must be at least 20 characters.');
      return;
    }
    if (requiredSkills.length === 0) {
      setError('Please add at least one required skill.');
      return;
    }
    if (!budget || Number(budget) < 10) {
      setError('Budget must be at least ₹10.');
      return;
    }
    if (!duration.trim() || !deadline) {
      setError('Estimated duration and deadline are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        subdomain,
        location,
        workArrangement,
        requiredSkills,
        budget: Number(budget),
        paymentModel,
        experienceLevel,
        duration: duration.trim(),
        deadline,
        visibility,
        milestones: milestones
          .filter((m) => m.title.trim() && Number(m.amount) >= 1)
          .map((m) => ({
            title: m.title.trim(),
            description: m.description.trim(),
            amount: Number(m.amount),
            dueDate: m.dueDate || null,
          })),
        attachments: attachments.filter((a) => a.name.trim() && a.url.trim()),
        status: targetStatus,
      };

      if (isEditing) {
        await projectAPI.update(id, payload);
        showToast('Project updated successfully!', 'success');
        navigate(`/projects/${id}`);
      } else {
        const { data } = await projectAPI.create(payload);
        showToast(
          targetStatus === 'Draft'
            ? 'Project saved as draft.'
            : 'Project published! Matching freelancers are ready.',
          'success'
        );
        navigate(`/projects/${data.project._id}`);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to permanently delete this project?')) return;
    try {
      await projectAPI.remove(id);
      showToast('Project deleted.', 'info');
      navigate('/my-projects');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading project details..." />;

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: 880 }}>
        <div className="page-header">
          <div>
            <h1 className="page-title">{isEditing ? 'Edit Project' : 'Post a New Project'}</h1>
            <p className="page-subtitle">
              Define scope, payment model, experience level, attachments, and milestone checkpoints.
            </p>
          </div>
          {isEditing && (
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleDelete}>
              <Trash2 size={15} /> Delete Project
            </button>
          )}
        </div>

        <div className="card" style={{ padding: 28 }}>
          {error && <div className="alert alert-error">{error}</div>}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitWithStatus('Open');
            }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="proj-title">Project Title</label>
              <input
                id="proj-title"
                type="text"
                className="form-control"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Build a Full-Stack E-Commerce Admin Dashboard"
                required
              />
            </div>

            <div className="grid-3" style={{ gap: 16 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="proj-category">Domain</label>
                <select
                  id="proj-category"
                  className="form-control"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setSubdomain('');
                  }}
                >
                  {PROJECT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-subdomain">Subdomain</label>
                <select
                  id="proj-subdomain"
                  className="form-control"
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value)}
                >
                  <option value="">General / Any Subdomain</option>
                  {(PROJECT_CATEGORIES_META.find((m) => m.name === category)?.subdomains || []).map((sub) => (
                    <option key={sub.slug} value={sub.name}>{sub.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-location">Indian Location</label>
                <select
                  id="proj-location"
                  className="form-control"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                >
                  {INDIAN_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-arrangement">Work Arrangement</label>
                <select
                  id="proj-arrangement"
                  className="form-control"
                  value={workArrangement}
                  onChange={(e) => setWorkArrangement(e.target.value)}
                >
                  {WORK_ARRANGEMENTS.map((w) => (
                    <option key={w.value} value={w.value}>{w.label}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-model">Payment Model</label>
                <select
                  id="proj-model"
                  className="form-control"
                  value={paymentModel}
                  onChange={(e) => setPaymentModel(e.target.value)}
                >
                  <option value="fixed">Fixed Price (INR &#8377;)</option>
                  <option value="hourly">Hourly Rate (INR &#8377;/hr)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-exp">Experience Level</label>
                <select
                  id="proj-exp"
                  className="form-control"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                >
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>{lvl.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="form-label" htmlFor="proj-desc" style={{ marginBottom: 0 }}>
                  Project Description
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleTemplateGenerate}
                  disabled={templateGenerating}
                >
                  <Sparkles size={14} color="var(--accent)" />
                  {templateGenerating ? 'Generating...' : 'Draft Brief & Skills'}
                </button>
              </div>
              <textarea
                id="proj-desc"
                className="form-control"
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline goals, features, deliverables, and acceptance criteria..."
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="proj-skill-input">Required Skills</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <input
                  id="proj-skill-input"
                  type="text"
                  className="form-control"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkill(skillInput);
                    }
                  }}
                  placeholder="Type a skill (e.g. React) and click Add"
                />
                <button type="button" className="btn btn-secondary" onClick={() => addSkill(skillInput)}>
                  <Plus size={16} /> Add
                </button>
              </div>

              {requiredSkills.length > 0 && (
                <div className="skill-list" style={{ marginBottom: 10 }}>
                  {requiredSkills.map((s) => (
                    <span key={s} className="skill-chip matched">
                      {s}
                      <button
                        type="button"
                        onClick={() => removeSkill(s)}
                        aria-label={`Remove ${s}`}
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex' }}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="skill-list">
                {POPULAR_SKILLS.map((s) => (
                  <button key={s} type="button" className="prompt-pill" onClick={() => addSkill(s)}>
                    + {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-4" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="proj-budget">Budget (INR &#8377;)</label>
                <input
                  id="proj-budget"
                  type="number"
                  min="10"
                  className="form-control"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="2000"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-duration">Duration</label>
                <input
                  id="proj-duration"
                  type="text"
                  className="form-control"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="3 weeks"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-deadline">Deadline</label>
                <input
                  id="proj-deadline"
                  type="date"
                  className="form-control"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-visibility">Visibility</label>
                <select
                  id="proj-visibility"
                  className="form-control"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                >
                  <option value="public">Public</option>
                  <option value="invite_only">Invite Only</option>
                </select>
              </div>
            </div>

            {/* Milestones Builder */}
            <div className="form-group" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Project Milestones (Optional)</label>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addMilestone}>
                  <Plus size={14} /> Add Milestone
                </button>
              </div>
              {milestones.map((m, idx) => (
                <div key={idx} className="card-stone" style={{ padding: 14, marginBottom: 10 }}>
                  <div className="grid-3" style={{ gap: 10, marginBottom: 8 }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Milestone title"
                      value={m.title}
                      onChange={(e) => updateMilestone(idx, 'title', e.target.value)}
                    />
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      placeholder="Amount (₹)"
                      value={m.amount}
                      onChange={(e) => updateMilestone(idx, 'amount', e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="date"
                        className="form-control"
                        value={m.dueDate}
                        onChange={(e) => updateMilestone(idx, 'dueDate', e.target.value)}
                      />
                      <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => removeMilestone(idx)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Deliverable description..."
                    value={m.description}
                    onChange={(e) => updateMilestone(idx, 'description', e.target.value)}
                  />
                </div>
              ))}
            </div>

            {/* Attachments */}
            <div className="form-group" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Project Attachments &amp; Reference Files (Optional)</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: uploadingAttachment ? 'wait' : 'pointer', marginBottom: 0 }}>
                    <Upload size={14} />
                    {uploadingAttachment ? 'Uploading...' : 'Upload File'}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                      onChange={handleAttachmentFileUpload}
                      disabled={uploadingAttachment}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addAttachment}>
                    <Plus size={14} /> Add Link
                  </button>
                </div>
              </div>
              {attachments.map((att, idx) => (
                <div key={idx} className="grid-2" style={{ gap: 10, marginBottom: 8 }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Document name (e.g. Wireframes.pdf)"
                    value={att.name}
                    onChange={(e) => updateAttachment(idx, 'name', e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="url"
                      className="form-control"
                      placeholder="https://..."
                      value={att.url}
                      onChange={(e) => updateAttachment(idx, 'url', e.target.value)}
                    />
                    <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => removeAttachment(idx)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
                Cancel
              </button>
              {!isEditing && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={() => submitWithStatus('Draft')}
                >
                  Save as Draft
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Project'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
