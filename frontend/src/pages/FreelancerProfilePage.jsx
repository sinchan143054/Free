import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  Briefcase,
  ExternalLink,
  Flag,
  Globe,
  GraduationCap,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { adminAPI, messageAPI, projectAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ServiceCard from '../components/ServiceCard';
import { LoadingSpinner } from '../components/LoadingState';
import { extractErrorMessage, formatCurrency, formatDate, getInitials } from '../utils/formatters';

export default function FreelancerProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [portfolios, setPortfolios] = useState([]);
  const [services, setServices] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [completedProjects, setCompletedProjects] = useState([]);

  // Invite modal for clients
  const [inviteOpen, setInviteOpen] = useState(false);
  const [clientOpenProjects, setClientOpenProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [inviteNote, setInviteNote] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setLoading(true);
      setError('');
      try {
        const { data } = await userAPI.getProfile(id);
        if (!cancelled) {
          setProfile(data.user);
          setPortfolios(data.portfolios || []);
          setServices(data.services || []);
          setReviews(data.reviews || []);
          setCompletedProjects(data.completedProjects || []);
        }
      } catch (err) {
        if (!cancelled) setError(extractErrorMessage(err, 'Profile not found.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleMessage = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/freelancers/${id}` } } });
      return;
    }
    try {
      const { data } = await messageAPI.startConversation({ recipientId: profile._id });
      navigate(`/messages?conversationId=${data.conversation._id}`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const openInviteModal = async () => {
    try {
      const { data } = await projectAPI.list({ mine: 'true', status: 'Open', limit: 20 });
      const openList = data.projects || [];
      setClientOpenProjects(openList);
      setSelectedProjectId(openList[0]?._id || '');
      setInviteOpen(true);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    try {
      const { data } = await projectAPI.invite(selectedProjectId, {
        freelancerId: profile._id,
        note: inviteNote.trim(),
      });
      showToast(data.message, 'success');
      setInviteOpen(false);
      setInviteNote('');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleReportUser = async () => {
    const reason = window.prompt('Describe why you are reporting this profile:');
    if (!reason || !reason.trim()) return;
    try {
      await adminAPI.createReport({
        targetType: 'user',
        targetId: profile._id,
        reason: reason.trim(),
      });
      showToast('Report submitted for Trust & Safety review.', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading freelancer profile..." />;
  if (error || !profile) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="alert alert-error">{error || 'Profile not found.'}</div>
          <Link to="/freelancers" className="btn btn-secondary">Back to Freelancers</Link>
        </div>
      </section>
    );
  }

  const isOwnProfile = currentUser && currentUser._id === profile._id;
  const links = profile.professionalLinks || {};

  return (
    <section className="page-section">
      <div className="container">
        {/* Header Card */}
        <div className="card" style={{ marginBottom: 24, padding: 28 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 20, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
              {profile.profileImage ? (
                <img src={profile.profileImage} alt={profile.name} className="avatar avatar-lg" />
              ) : (
                <div className="avatar avatar-lg">{getInitials(profile.name)}</div>
              )}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h1 className="page-title" style={{ fontSize: '1.6rem' }}>{profile.name}</h1>
                  {profile.isVerified && <ShieldCheck size={18} color="var(--teal)" title="Verified" />}
                  {profile.availability && (
                    <span className="badge badge-success" style={{ textTransform: 'capitalize' }}>
                      {profile.availability}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--accent)', marginTop: 2 }}>
                  {profile.title || 'Independent Freelancer'}
                  {profile.primaryCategory ? ` • ${profile.primaryCategory}` : ''}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Star size={15} fill="#f59e0b" color="#f59e0b" />
                    <strong>{profile.averageRating ? profile.averageRating.toFixed(1) : 'New'}</strong>
                    ({profile.totalReviews} reviews)
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Briefcase size={15} />
                    {profile.completedProjectsCount} completed projects
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={15} />
                    {profile.location || 'Remote'}
                  </span>
                  {profile.hourlyRate > 0 && (
                    <strong className="mono">{formatCurrency(profile.hourlyRate)}/hr</strong>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {profile.resume?.url && (
                <a
                  href={profile.resume.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  View Resume ({profile.resume.originalName || 'CV'})
                </a>
              )}
              {isOwnProfile ? (
                <Link to="/settings" className="btn btn-primary btn-sm">
                  Edit Profile &amp; Services
                </Link>
              ) : (
                <>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleMessage}>
                    <MessageSquare size={15} /> Message
                  </button>
                  {currentUser?.role === 'client' && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={openInviteModal}>
                      <Send size={14} /> Invite to Project
                    </button>
                  )}
                  {isAuthenticated && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={handleReportUser} title="Report user">
                      <Flag size={14} />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="grid-3" style={{ alignItems: 'start' }}>
          {/* Left column */}
          <div style={{ display: 'grid', gap: 20 }}>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Biography</h3>
              <p style={{ margin: 0, color: 'var(--slate-600)', whiteSpace: 'pre-wrap' }}>
                {profile.bio || 'No biography added yet.'}
              </p>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Skills</h3>
              {profile.skills?.length ? (
                <div className="skill-list">
                  {profile.skills.map((skill) => (
                    <span key={skill} className="skill-chip">{skill}</span>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, color: 'var(--slate-500)', fontSize: '0.9rem' }}>No skills listed yet.</p>
              )}
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Award size={18} color="var(--accent)" /> Experience &amp; Languages
              </h3>
              <p style={{ margin: '0 0 10px', color: 'var(--slate-600)', whiteSpace: 'pre-wrap' }}>
                {profile.experience || 'Experience details not provided yet.'}
              </p>
              {profile.languages?.length > 0 && (
                <div style={{ fontSize: '0.84rem', color: 'var(--slate-600)' }}>
                  <strong>Languages:</strong> {profile.languages.join(', ')}
                </div>
              )}
            </div>

            {profile.education?.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <GraduationCap size={18} color="var(--teal)" /> Education
                </h3>
                <div style={{ display: 'grid', gap: 10 }}>
                  {profile.education.map((edu, i) => (
                    <div key={i} style={{ fontSize: '0.88rem' }}>
                      <strong>{edu.degree}</strong>
                      <div style={{ color: 'var(--slate-600)' }}>
                        {edu.institution} {edu.year ? `• ${edu.year}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profile.certifications?.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Certifications</h3>
                <div style={{ display: 'grid', gap: 10 }}>
                  {profile.certifications.map((cert, i) => (
                    <div key={i} style={{ fontSize: '0.88rem' }}>
                      <strong>{cert.title}</strong>
                      <div style={{ color: 'var(--slate-600)' }}>
                        {cert.issuer} {cert.year ? `• ${cert.year}` : ''}
                      </div>
                      {cert.credentialUrl && (
                        <a href={cert.credentialUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 600 }}>
                          Verify Credential &rarr;
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(links.website || links.linkedin || links.github || links.portfolio) && (
              <div className="card">
                <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Globe size={18} color="var(--accent)" /> Professional Links
                </h3>
                <div style={{ display: 'grid', gap: 6, fontSize: '0.86rem' }}>
                  {Object.entries(links).map(([k, url]) =>
                    url ? (
                      <a key={k} href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ textTransform: 'capitalize' }}>{k}</span> <ExternalLink size={13} />
                      </a>
                    ) : null
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right 2 columns */}
          <div className="span-2-desktop" style={{ display: 'grid', gap: 22 }}>
            {/* Service Packages */}
            {services.length > 0 && (
              <div className="card">
                <h3 style={{ marginTop: 0 }}>Service Packages ({services.length})</h3>
                <div className="grid-2">
                  {services.map((svc) => (
                    <ServiceCard key={svc._id} service={{ ...svc, freelancerId: profile }} />
                  ))}
                </div>
              </div>
            )}

            {/* Portfolio */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Portfolio Projects ({portfolios.length})</h3>
                {isOwnProfile && (
                  <Link to="/settings" className="btn btn-secondary btn-sm">Manage Portfolio</Link>
                )}
              </div>

              {portfolios.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--slate-500)' }}>No portfolio items uploaded yet.</p>
              ) : (
                <div className="grid-2">
                  {portfolios.map((item) => (
                    <div key={item._id} className="card-stone" style={{ padding: 16 }}>
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8, marginBottom: 10 }}
                        />
                      )}
                      {item.category && (
                        <span className="badge badge-accent" style={{ marginBottom: 6 }}>{item.category}</span>
                      )}
                      <div style={{ fontWeight: 700, fontSize: '1rem' }}>{item.title}</div>
                      <p style={{ fontSize: '0.86rem', color: 'var(--slate-600)', margin: '6px 0 10px' }}>
                        {item.description}
                      </p>
                      <div className="skill-list" style={{ marginBottom: 10 }}>
                        {(item.technologies || []).map((t) => (
                          <span key={t} className="skill-chip">{t}</span>
                        ))}
                      </div>
                      {item.projectLink && (
                        <a
                          href={item.projectLink}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.84rem', fontWeight: 600, color: 'var(--accent)' }}
                        >
                          View Project <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completed Projects */}
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Completed Projects ({completedProjects.length})</h3>
              {completedProjects.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--slate-500)' }}>No completed marketplace projects yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {completedProjects.map((proj) => (
                    <div
                      key={proj._id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        border: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <Link to={`/projects/${proj._id}`} style={{ fontWeight: 600 }}>
                          {proj.title}
                        </Link>
                        <div style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>
                          {proj.category} &bull; Completed {formatDate(proj.createdAt)}
                        </div>
                      </div>
                      <strong className="mono">{formatCurrency(proj.budget)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Reviews */}
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Client Ratings &amp; Reviews ({reviews.length})</h3>
              {reviews.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--slate-500)' }}>No client reviews yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: 14 }}>
                  {reviews.map((rev) => (
                    <div key={rev._id} className="card-stone" style={{ padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div>
                          <strong>{rev.clientId?.companyName || rev.clientId?.name || 'Client'}</strong>
                          <span style={{ fontSize: '0.8rem', color: 'var(--slate-500)', marginLeft: 8 }}>
                            on {rev.projectId?.title || 'Project'}
                          </span>
                        </div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              size={14}
                              fill={star <= rev.rating ? '#f59e0b' : 'none'}
                              color={star <= rev.rating ? '#f59e0b' : '#cbd5e1'}
                            />
                          ))}
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--slate-600)' }}>
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Invite Modal */}
        {inviteOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <h3 style={{ marginTop: 0 }}>Invite {profile.name} to a Project</h3>
              {clientOpenProjects.length === 0 ? (
                <div>
                  <p style={{ color: 'var(--slate-600)' }}>You have no Open projects right now.</p>
                  <Link to="/post-project" className="btn btn-primary btn-sm">Post a Project</Link>
                </div>
              ) : (
                <form onSubmit={handleSendInvite}>
                  <div className="form-group">
                    <label className="form-label">Select Open Project</label>
                    <select
                      className="form-control"
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                    >
                      {clientOpenProjects.map((p) => (
                        <option key={p._id} value={p._id}>{p.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Personal Note (Optional)</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={inviteNote}
                      onChange={(e) => setInviteNote(e.target.value)}
                      placeholder="Share why you think they are a great fit..."
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setInviteOpen(false)}>Cancel</button>
                    <button type="submit" className="btn btn-primary">Send Invitation</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
