import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, CheckCircle2, Sparkles, UserCheck } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';

export default function RoleSelectPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleSelect = (role) => {
    navigate(`/register?role=${role}`, { state: location.state });
  };

  return (
    <section className="page-section" style={{ paddingTop: 48, paddingBottom: 64 }}>
      <div className="container" style={{ maxWidth: 920 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ display: 'inline-flex', marginBottom: 14 }}>
            <BrandLogo size={38} light={false} />
          </div>
          <div>
            <span className="eyebrow">
              <Sparkles size={13} />
              Choose Your Workspace
            </span>
          </div>
          <h1 className="page-title" style={{ fontSize: 'clamp(1.75rem, 3.4vw, 2.5rem)', marginTop: 6 }}>
            How would you like to use Freelancer Hub?
          </h1>
          <p className="page-subtitle" style={{ maxWidth: 560, margin: '8px auto 0' }}>
            Select your role to tailor your onboarding, authentication, and dedicated workspace.
          </p>
        </div>

        <div className="role-select-grid">
          <button
            type="button"
            className="role-card"
            onClick={() => handleSelect('freelancer')}
          >
            <div className="role-card-icon">
              <UserCheck size={26} />
            </div>
            <div>
              <span className="badge badge-accent" style={{ marginBottom: 8 }}>Option 1 &bull; Independent Talent</span>
              <h2 style={{ margin: '4px 0 6px', fontSize: '1.35rem', color: 'var(--ink-900)' }}>
                I AM A FREELANCER
              </h2>
              <p style={{ margin: 0, color: 'var(--slate-600)', fontSize: '0.92rem', lineHeight: 1.55 }}>
                I want to find projects, apply for jobs and work with clients.
              </p>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-700)', fontSize: '0.86rem', display: 'grid', gap: 6 }}>
              <li>Upload PDF/DOCX resume &amp; certifications</li>
              <li>Apply to remote, hybrid &amp; on-site projects in India</li>
              <li>Publish 3-tier fixed-scope service packages</li>
            </ul>
            <div style={{ marginTop: 'auto', paddingTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--accent)' }}>
              Continue as Freelancer <ArrowRight size={16} />
            </div>
          </button>

          <button
            type="button"
            className="role-card client-card"
            onClick={() => handleSelect('client')}
          >
            <div className="role-card-icon">
              <Briefcase size={26} />
            </div>
            <div>
              <span className="badge badge-open" style={{ marginBottom: 8 }}>Option 2 &bull; Businesses &amp; Founders</span>
              <h2 style={{ margin: '4px 0 6px', fontSize: '1.35rem', color: 'var(--ink-900)' }}>
                I AM A CLIENT
              </h2>
              <p style={{ margin: 0, color: 'var(--slate-600)', fontSize: '0.92rem', lineHeight: 1.55 }}>
                I want to publish projects, receive applications and hire freelancers.
              </p>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-700)', fontSize: '0.86rem', display: 'grid', gap: 6 }}>
              <li>Post across 35+ domains &amp; Indian cities</li>
              <li>Inspect freelancer resumes, skills &amp; match scores</li>
              <li>Track milestones, deliverables &amp; invoices</li>
            </ul>
            <div style={{ marginTop: 'auto', paddingTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--teal)' }}>
              Continue as Client <ArrowRight size={16} />
            </div>
          </button>
        </div>

        <div style={{ textAlign: 'center', marginTop: 28, fontSize: '0.9rem', color: 'var(--slate-600)' }}>
          Already have an account?{' '}
          <Link to="/login" state={location.state} style={{ color: 'var(--accent)', fontWeight: 700 }}>
            <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Log in to your dashboard
          </Link>
        </div>
      </div>
    </section>
  );
}
