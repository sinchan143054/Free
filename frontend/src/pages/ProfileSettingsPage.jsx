import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, Edit3, FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import { authAPI, portfolioAPI, serviceAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AVAILABILITY_OPTIONS,
  EXPERIENCE_LEVELS,
  POPULAR_SKILLS,
  PROJECT_CATEGORIES,
} from '../utils/constants';
import { extractErrorMessage, formatCurrency, getInitials, getStatusBadgeClass } from '../utils/formatters';

export default function ProfileSettingsPage() {
  const { user, updateLocalUser, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'profile');

  // Profile fields
  const [name, setName] = useState(user?.name || '');
  const [title, setTitle] = useState(user?.title || '');
  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [primaryCategory, setPrimaryCategory] = useState(user?.primaryCategory || PROJECT_CATEGORIES[0]);
  const [bio, setBio] = useState(user?.bio || '');
  const [experience, setExperience] = useState(user?.experience || '');
  const [experienceLevel, setExperienceLevel] = useState(user?.experienceLevel || 'intermediate');
  const [availability, setAvailability] = useState(user?.availability || 'available');
  const [hourlyRate, setHourlyRate] = useState(String(user?.hourlyRate || ''));
  const [location, setLocation] = useState(user?.location || '');
  const [profileImage, setProfileImage] = useState(user?.profileImage || '');
  const [skills, setSkills] = useState(user?.skills || []);
  const [skillInput, setSkillInput] = useState('');
  const [languages, setLanguages] = useState((user?.languages || ['English']).join(', '));
  const [education, setEducation] = useState(user?.education || []);
  const [certifications, setCertifications] = useState(user?.certifications || []);
  const [resumeInfo, setResumeInfo] = useState(user?.resume || {});
  const [uploadingResume, setUploadingResume] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [links, setLinks] = useState({
    website: user?.professionalLinks?.website || '',
    linkedin: user?.professionalLinks?.linkedin || '',
    github: user?.professionalLinks?.github || '',
    portfolio: user?.professionalLinks?.portfolio || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Portfolio state
  const [portfolios, setPortfolios] = useState([]);
  const [editingPortfolioId, setEditingPortfolioId] = useState('');
  const [portTitle, setPortTitle] = useState('');
  const [portCategory, setPortCategory] = useState(PROJECT_CATEGORIES[0]);
  const [portDesc, setPortDesc] = useState('');
  const [portLink, setPortLink] = useState('');
  const [portImage, setPortImage] = useState('');
  const [portTech, setPortTech] = useState('');
  const [savingPortfolio, setSavingPortfolio] = useState(false);

  // Service Packages state (freelancer)
  const [myServices, setMyServices] = useState([]);
  const [editingServiceId, setEditingServiceId] = useState('');
  const [svcTitle, setSvcTitle] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcCategory, setSvcCategory] = useState(PROJECT_CATEGORIES[0]);
  const [svcSkills, setSvcSkills] = useState('');
  const [svcImage, setSvcImage] = useState('');
  const [svcStatus, setSvcStatus] = useState('published');
  const [basicPkg, setBasicPkg] = useState({ title: 'Basic', description: '', price: 150, deliveryDays: 3, revisions: 2, inclusions: '' });
  const [stdPkg, setStdPkg] = useState({ enabled: false, title: 'Standard', description: '', price: 400, deliveryDays: 7, revisions: 3, inclusions: '' });
  const [premPkg, setPremPkg] = useState({ enabled: false, title: 'Premium', description: '', price: 850, deliveryDays: 14, revisions: 5, inclusions: '' });
  const [savingService, setSavingService] = useState(false);

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'freelancer') return;
    portfolioAPI
      .listByFreelancer(user._id)
      .then((res) => setPortfolios(res.data.portfolios || []))
      .catch(() => {});
    serviceAPI
      .mine()
      .then((res) => setMyServices(res.data.services || []))
      .catch(() => {});
  }, [user]);

  const addSkill = (raw) => {
    const cleaned = String(raw || '').trim();
    if (!cleaned) return;
    if (!skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSkills((prev) => [...prev, cleaned]);
    }
    setSkillInput('');
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatar', file);
    setUploadingAvatar(true);
    try {
      const { data } = await userAPI.uploadAvatar(formData);
      setProfileImage(data.profileImage || '');
      updateLocalUser(data.user);
      showToast('Profile picture uploaded!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('resume', file);
    setUploadingResume(true);
    try {
      const { data } = await userAPI.uploadResume(formData);
      setResumeInfo(data.resume || {});
      updateLocalUser(data.user);
      showToast('Resume uploaded successfully!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await userAPI.updateProfile({
        name: name.trim(),
        title: title.trim(),
        companyName: companyName.trim(),
        primaryCategory,
        bio: bio.trim(),
        experience: experience.trim(),
        experienceLevel,
        availability,
        hourlyRate: Number(hourlyRate) || 0,
        location: location.trim(),
        profileImage: profileImage.trim(),
        skills,
        languages,
        education,
        certifications,
        professionalLinks: links,
      });
      updateLocalUser(data.user, data.profileCompletion);
      await refreshUser();
      showToast('Profile settings saved!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePortfolio = async (e) => {
    e.preventDefault();
    setSavingPortfolio(true);
    try {
      const payload = {
        title: portTitle.trim(),
        category: portCategory,
        description: portDesc.trim(),
        projectLink: portLink.trim(),
        imageUrl: portImage.trim(),
        technologies: portTech,
      };
      if (editingPortfolioId) {
        const { data } = await portfolioAPI.update(editingPortfolioId, payload);
        setPortfolios((prev) => prev.map((p) => (p._id === editingPortfolioId ? data.portfolio : p)));
        showToast('Portfolio project updated!', 'success');
      } else {
        const { data } = await portfolioAPI.create(payload);
        setPortfolios((prev) => [data.portfolio, ...prev]);
        showToast('Portfolio project added!', 'success');
      }
      setEditingPortfolioId('');
      setPortTitle('');
      setPortDesc('');
      setPortLink('');
      setPortImage('');
      setPortTech('');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingPortfolio(false);
    }
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    setSavingService(true);
    try {
      const payload = {
        title: svcTitle.trim(),
        description: svcDesc.trim(),
        category: svcCategory,
        skills: svcSkills,
        images: svcImage.trim() ? [svcImage.trim()] : [],
        status: svcStatus,
        packages: {
          basic: {
            title: basicPkg.title,
            description: basicPkg.description,
            price: Number(basicPkg.price),
            deliveryDays: Number(basicPkg.deliveryDays),
            revisions: Number(basicPkg.revisions),
            inclusions: basicPkg.inclusions,
          },
          standard: stdPkg.enabled
            ? {
                title: stdPkg.title,
                description: stdPkg.description,
                price: Number(stdPkg.price),
                deliveryDays: Number(stdPkg.deliveryDays),
                revisions: Number(stdPkg.revisions),
                inclusions: stdPkg.inclusions,
              }
            : null,
          premium: premPkg.enabled
            ? {
                title: premPkg.title,
                description: premPkg.description,
                price: Number(premPkg.price),
                deliveryDays: Number(premPkg.deliveryDays),
                revisions: Number(premPkg.revisions),
                inclusions: premPkg.inclusions,
              }
            : null,
        },
      };

      if (editingServiceId) {
        const { data } = await serviceAPI.update(editingServiceId, payload);
        setMyServices((prev) => prev.map((s) => (s._id === editingServiceId ? data.service : s)));
        showToast('Service package updated!', 'success');
      } else {
        const { data } = await serviceAPI.create(payload);
        setMyServices((prev) => [data.service, ...prev]);
        showToast('Service package created!', 'success');
      }
      setEditingServiceId('');
      setSvcTitle('');
      setSvcDesc('');
      setSvcSkills('');
      setSvcImage('');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingService(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await authAPI.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: 960 }}>
        <div className="page-header">
          <div>
            <h1 className="page-title">Profile &amp; Workspace Settings</h1>
            <p className="page-subtitle">
              Manage your {user?.role} identity, skills, portfolio, service packages, and account security.
            </p>
          </div>
          <span className="badge badge-accent">{user?.role?.toUpperCase()}</span>
        </div>

        <div className="tabs">
          <button type="button" className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
            Profile &amp; Skills
          </button>
          {user?.role === 'freelancer' && (
            <>
              <button type="button" className={`tab-btn ${activeTab === 'portfolio' ? 'active' : ''}`} onClick={() => setActiveTab('portfolio')}>
                Portfolio ({portfolios.length})
              </button>
              <button type="button" className={`tab-btn ${activeTab === 'services' ? 'active' : ''}`} onClick={() => setActiveTab('services')}>
                Service Packages ({myServices.length})
              </button>
            </>
          )}
          <button type="button" className={`tab-btn ${activeTab === 'security' ? 'active' : ''}`} onClick={() => setActiveTab('security')}>
            Security
          </button>
        </div>

        {activeTab === 'profile' && (
          <form className="card" onSubmit={handleSaveProfile}>
            <h3 style={{ marginTop: 0 }}>Personal &amp; Professional Details</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18, marginBottom: 20 }}>
              {profileImage ? (
                <img src={profileImage} alt={name} className="avatar avatar-lg" />
              ) : (
                <div className="avatar avatar-lg">{getInitials(name)}</div>
              )}
              <div style={{ flex: 1, minWidth: 220 }}>
                <label className="form-label" htmlFor="settings-photo-url">Profile Photo URL</label>
                <input
                  id="settings-photo-url"
                  type="text"
                  className="form-control"
                  value={profileImage}
                  onChange={(e) => setProfileImage(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                />
                <div style={{ marginTop: 8, display: 'flex', gap: 10, alignItems: 'center' }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} /> {uploadingAvatar ? 'Uploading...' : 'Upload Image'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePhotoUpload} disabled={uploadingAvatar} />
                  </label>
                  {profileImage && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfileImage('')}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input type="text" className="form-control" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input type="email" className="form-control" value={user?.email || ''} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Professional Headline / Title</label>
                <input type="text" className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              {user?.role === 'client' ? (
                <div className="form-group">
                  <label className="form-label">Company Name</label>
                  <input type="text" className="form-control" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                </div>
              ) : (
                <div className="form-group">
                  <label className="form-label">Hourly Rate (INR &#8377;/hr)</label>
                  <input type="number" min="0" className="form-control" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
                </div>
              )}
              {user?.role === 'freelancer' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Primary Category</label>
                    <select className="form-control" value={primaryCategory} onChange={(e) => setPrimaryCategory(e.target.value)}>
                      {PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Experience Level</label>
                    <select className="form-control" value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
                      {EXPERIENCE_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Availability</label>
                    <select className="form-control" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                      {AVAILABILITY_OPTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                    </select>
                  </div>
                </>
              )}
              <div className="form-group">
                <label className="form-label">Location</label>
                <input type="text" className="form-control" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Languages (comma separated)</label>
                <input type="text" className="form-control" value={languages} onChange={(e) => setLanguages(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Experience Summary</label>
                <input type="text" className="form-control" value={experience} onChange={(e) => setExperience(e.target.value)} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Biography</label>
              <textarea className="form-control" rows={4} value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Skills</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <input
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
                  placeholder="Add a skill..."
                />
                <button type="button" className="btn btn-secondary" onClick={() => addSkill(skillInput)}>
                  <Plus size={15} /> Add
                </button>
              </div>
              <div className="skill-list" style={{ marginBottom: 8 }}>
                {skills.map((s) => (
                  <span key={s} className="skill-chip matched">
                    {s}
                    <button type="button" onClick={() => setSkills((prev) => prev.filter((item) => item !== s))} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="skill-list">
                {POPULAR_SKILLS.map((s) => (
                  <button key={s} type="button" className="prompt-pill" onClick={() => addSkill(s)}>+ {s}</button>
                ))}
              </div>
            </div>

            {user?.role === 'freelancer' && (
              <>
                <div className="form-group" style={{ padding: 16, borderRadius: 12, background: 'var(--canvas)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <label className="form-label" style={{ marginBottom: 2 }}>
                        <FileText size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                        Resume / CV (PDF, DOC, DOCX — max 5 MB)
                      </label>
                      <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                        {resumeInfo?.url ? (
                          <span>
                            Current: <a href={resumeInfo.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600 }}>{resumeInfo.originalName || 'View Uploaded Resume'}</a>
                          </span>
                        ) : (
                          'No resume uploaded yet. Upload to attach automatically to proposals.'
                        )}
                      </div>
                    </div>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> {uploadingResume ? 'Uploading...' : 'Upload Resume'}
                      <input type="file" accept=".pdf,.doc,.docx" hidden onChange={handleResumeUpload} disabled={uploadingResume} />
                    </label>
                  </div>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      <Award size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Certifications
                    </label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setCertifications((prev) => [...prev, { title: '', issuer: '', year: '', credentialUrl: '' }])}
                    >
                      <Plus size={13} /> Add Certification
                    </button>
                  </div>
                  {certifications.map((cert, idx) => (
                    <div key={idx} className="grid-4" style={{ gap: 8, marginBottom: 8 }}>
                      <input type="text" className="form-control" placeholder="Certification Title" value={cert.title} onChange={(e) => setCertifications((prev) => prev.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)))} />
                      <input type="text" className="form-control" placeholder="Issuer (e.g. AWS, ICAI)" value={cert.issuer} onChange={(e) => setCertifications((prev) => prev.map((it, i) => (i === idx ? { ...it, issuer: e.target.value } : it)))} />
                      <input type="text" className="form-control" placeholder="Year" value={cert.year} onChange={(e) => setCertifications((prev) => prev.map((it, i) => (i === idx ? { ...it, year: e.target.value } : it)))} />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input type="url" className="form-control" placeholder="Credential URL (optional)" value={cert.credentialUrl} onChange={(e) => setCertifications((prev) => prev.map((it, i) => (i === idx ? { ...it, credentialUrl: e.target.value } : it)))} />
                        <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setCertifications((prev) => prev.filter((_, i) => i !== idx))}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Education</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEducation((prev) => [...prev, { degree: '', institution: '', year: '' }])}
                    >
                      <Plus size={13} /> Add Education
                    </button>
                  </div>
                  {education.map((edu, idx) => (
                    <div key={idx} className="grid-3" style={{ gap: 8, marginBottom: 8 }}>
                      <input type="text" className="form-control" placeholder="Degree (e.g. MCA)" value={edu.degree} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, degree: e.target.value } : it)))} />
                      <input type="text" className="form-control" placeholder="Institution" value={edu.institution} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, institution: e.target.value } : it)))} />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input type="text" className="form-control" placeholder="Year" value={edu.year} onChange={(e) => setEducation((prev) => prev.map((it, i) => (i === idx ? { ...it, year: e.target.value } : it)))} />
                        <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setEducation((prev) => prev.filter((_, i) => i !== idx))}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Website URL</label>
                    <input type="url" className="form-control" value={links.website} onChange={(e) => setLinks({ ...links, website: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">LinkedIn URL</label>
                    <input type="url" className="form-control" value={links.linkedin} onChange={(e) => setLinks({ ...links, linkedin: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">GitHub URL</label>
                    <input type="url" className="form-control" value={links.github} onChange={(e) => setLinks({ ...links, github: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">External Portfolio URL</label>
                    <input type="url" className="form-control" value={links.portfolio} onChange={(e) => setLinks({ ...links, portfolio: e.target.value })} />
                  </div>
                </div>
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save Profile Settings'}
              </button>
            </div>
          </form>
        )}

        {activeTab === 'portfolio' && user?.role === 'freelancer' && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>{editingPortfolioId ? 'Edit Portfolio Project' : 'Add Portfolio Project'}</h3>
            <form onSubmit={handleSavePortfolio} style={{ marginBottom: 22 }}>
              <div className="grid-2" style={{ gap: 14 }}>
                <div className="form-group">
                  <label className="form-label">Project Title</label>
                  <input type="text" className="form-control" value={portTitle} onChange={(e) => setPortTitle(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-control" value={portCategory} onChange={(e) => setPortCategory(e.target.value)}>
                    {PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Project URL</label>
                  <input type="url" className="form-control" value={portLink} onChange={(e) => setPortLink(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Cover Image URL</label>
                  <input type="url" className="form-control" value={portImage} onChange={(e) => setPortImage(e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Technologies / Tools (comma separated)</label>
                <input type="text" className="form-control" value={portTech} onChange={(e) => setPortTech(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-control" rows={3} value={portDesc} onChange={(e) => setPortDesc(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary" disabled={savingPortfolio}>
                  {savingPortfolio ? 'Saving...' : editingPortfolioId ? 'Update Portfolio' : 'Add Portfolio Item'}
                </button>
                {editingPortfolioId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setEditingPortfolioId('');
                      setPortTitle('');
                      setPortDesc('');
                      setPortLink('');
                      setPortImage('');
                      setPortTech('');
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>

            <div className="grid-2">
              {portfolios.map((item) => (
                <div key={item._id} className="card-stone" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10 }}>
                    <strong>{item.title}</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingPortfolioId(item._id);
                          setPortTitle(item.title);
                          setPortCategory(item.category || PROJECT_CATEGORIES[0]);
                          setPortDesc(item.description);
                          setPortLink(item.projectLink || '');
                          setPortImage(item.imageUrl || '');
                          setPortTech((item.technologies || []).join(', '));
                        }}
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={async () => {
                          await portfolioAPI.remove(item._id);
                          setPortfolios((prev) => prev.filter((p) => p._id !== item._id));
                          showToast('Portfolio item removed.', 'info');
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--slate-600)', margin: '6px 0' }}>{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'services' && user?.role === 'freelancer' && (
          <div style={{ display: 'grid', gap: 22 }}>
            <form className="card" onSubmit={handleSaveService}>
              <h3 style={{ marginTop: 0 }}>{editingServiceId ? 'Edit Service Package' : 'Create 3-Tier Service Package'}</h3>
              <div className="grid-2" style={{ gap: 14 }}>
                <div className="form-group">
                  <label className="form-label">Service Title</label>
                  <input type="text" className="form-control" value={svcTitle} onChange={(e) => setSvcTitle(e.target.value)} placeholder="I will build a..." required />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-control" value={svcCategory} onChange={(e) => setSvcCategory(e.target.value)}>
                    {PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Skills (comma separated)</label>
                  <input type="text" className="form-control" value={svcSkills} onChange={(e) => setSvcSkills(e.target.value)} placeholder="React, Node.js, MongoDB" />
                </div>
                <div className="form-group">
                  <label className="form-label">Cover Image URL</label>
                  <input type="url" className="form-control" value={svcImage} onChange={(e) => setSvcImage(e.target.value)} placeholder="https://..." />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Service Description</label>
                <textarea className="form-control" rows={3} value={svcDesc} onChange={(e) => setSvcDesc(e.target.value)} required />
              </div>

              <div className="grid-3" style={{ gap: 12, marginBottom: 14 }}>
                {/* Basic */}
                <div className="card-stone" style={{ padding: 14 }}>
                  <strong>Basic Package (Required)</strong>
                  <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                    <input type="text" className="form-control" placeholder="Tier Title" value={basicPkg.title} onChange={(e) => setBasicPkg({ ...basicPkg, title: e.target.value })} required />
                    <input type="number" min="5" className="form-control" placeholder="Price ($)" value={basicPkg.price} onChange={(e) => setBasicPkg({ ...basicPkg, price: e.target.value })} required />
                    <input type="number" min="1" className="form-control" placeholder="Delivery Days" value={basicPkg.deliveryDays} onChange={(e) => setBasicPkg({ ...basicPkg, deliveryDays: e.target.value })} required />
                    <input type="number" min="0" className="form-control" placeholder="Revisions" value={basicPkg.revisions} onChange={(e) => setBasicPkg({ ...basicPkg, revisions: e.target.value })} />
                    <input type="text" className="form-control" placeholder="Inclusions (comma separated)" value={basicPkg.inclusions} onChange={(e) => setBasicPkg({ ...basicPkg, inclusions: e.target.value })} />
                  </div>
                </div>

                {/* Standard */}
                <div className="card-stone" style={{ padding: 14 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    <input type="checkbox" checked={stdPkg.enabled} onChange={(e) => setStdPkg({ ...stdPkg, enabled: e.target.checked })} />
                    Standard Package
                  </label>
                  {stdPkg.enabled && (
                    <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                      <input type="text" className="form-control" placeholder="Tier Title" value={stdPkg.title} onChange={(e) => setStdPkg({ ...stdPkg, title: e.target.value })} />
                      <input type="number" min="5" className="form-control" placeholder="Price ($)" value={stdPkg.price} onChange={(e) => setStdPkg({ ...stdPkg, price: e.target.value })} />
                      <input type="number" min="1" className="form-control" placeholder="Delivery Days" value={stdPkg.deliveryDays} onChange={(e) => setStdPkg({ ...stdPkg, deliveryDays: e.target.value })} />
                      <input type="number" min="0" className="form-control" placeholder="Revisions" value={stdPkg.revisions} onChange={(e) => setStdPkg({ ...stdPkg, revisions: e.target.value })} />
                      <input type="text" className="form-control" placeholder="Inclusions" value={stdPkg.inclusions} onChange={(e) => setStdPkg({ ...stdPkg, inclusions: e.target.value })} />
                    </div>
                  )}
                </div>

                {/* Premium */}
                <div className="card-stone" style={{ padding: 14 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    <input type="checkbox" checked={premPkg.enabled} onChange={(e) => setPremPkg({ ...premPkg, enabled: e.target.checked })} />
                    Premium Package
                  </label>
                  {premPkg.enabled && (
                    <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                      <input type="text" className="form-control" placeholder="Tier Title" value={premPkg.title} onChange={(e) => setPremPkg({ ...premPkg, title: e.target.value })} />
                      <input type="number" min="5" className="form-control" placeholder="Price ($)" value={premPkg.price} onChange={(e) => setPremPkg({ ...premPkg, price: e.target.value })} />
                      <input type="number" min="1" className="form-control" placeholder="Delivery Days" value={premPkg.deliveryDays} onChange={(e) => setPremPkg({ ...premPkg, deliveryDays: e.target.value })} />
                      <input type="number" min="0" className="form-control" placeholder="Revisions" value={premPkg.revisions} onChange={(e) => setPremPkg({ ...premPkg, revisions: e.target.value })} />
                      <input type="text" className="form-control" placeholder="Inclusions" value={premPkg.inclusions} onChange={(e) => setPremPkg({ ...premPkg, inclusions: e.target.value })} />
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <select className="form-control" style={{ width: 'auto' }} value={svcStatus} onChange={(e) => setSvcStatus(e.target.value)}>
                  <option value="published">Published (Live in Marketplace)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="paused">Paused</option>
                </select>
                <div style={{ display: 'flex', gap: 8 }}>
                  {editingServiceId && (
                    <button type="button" className="btn btn-secondary" onClick={() => setEditingServiceId('')}>
                      Cancel Edit
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary" disabled={savingService}>
                    {savingService ? 'Saving...' : editingServiceId ? 'Update Service' : 'Publish Service'}
                  </button>
                </div>
              </div>
            </form>

            {myServices.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>My Published &amp; Draft Services</h3>
                <div style={{ display: 'grid', gap: 12 }}>
                  {myServices.map((svc) => (
                    <div key={svc._id} className="card-stone" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong>{svc.title}</strong>
                        <div style={{ fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                          {svc.category} &bull; From {formatCurrency(svc.packages?.basic?.price)} &bull;{' '}
                          <span className={getStatusBadgeClass(svc.status)}>{svc.status}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingServiceId(svc._id);
                            setSvcTitle(svc.title);
                            setSvcDesc(svc.description);
                            setSvcCategory(svc.category);
                            setSvcSkills((svc.skills || []).join(', '));
                            setSvcImage(svc.images?.[0] || '');
                            setSvcStatus(svc.status);
                            if (svc.packages?.basic) {
                              setBasicPkg({
                                ...svc.packages.basic,
                                inclusions: (svc.packages.basic.inclusions || []).join(', '),
                              });
                            }
                            if (svc.packages?.standard) {
                              setStdPkg({
                                enabled: true,
                                ...svc.packages.standard,
                                inclusions: (svc.packages.standard.inclusions || []).join(', '),
                              });
                            }
                            if (svc.packages?.premium) {
                              setPremPkg({
                                enabled: true,
                                ...svc.packages.premium,
                                inclusions: (svc.packages.premium.inclusions || []).join(', '),
                              });
                            }
                          }}
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={async () => {
                            await serviceAPI.remove(svc._id);
                            setMyServices((prev) => prev.filter((s) => s._id !== svc._id));
                            showToast('Service deleted.', 'info');
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'security' && (
          <form className="card" onSubmit={handlePasswordSubmit}>
            <h3 style={{ marginTop: 0 }}>Security &amp; Password</h3>
            <div className="grid-3" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="curr-pwd">Current Password</label>
                <input id="curr-pwd" type="password" className="form-control" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="new-pwd">New Password</label>
                <input id="new-pwd" type="password" className="form-control" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="conf-pwd">Confirm New Password</label>
                <input id="conf-pwd" type="password" className="form-control" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
