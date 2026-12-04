import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Briefcase, CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import BrandLogo from '../components/BrandLogo';
import { authAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../utils/formatters';

function getRedirectTarget(location, loggedInUser) {
  const from = location.state?.from;
  if (from?.pathname) {
    return `${from.pathname}${from.search || ''}${from.hash || ''}`;
  }
  if (loggedInUser?.role === 'admin') return '/admin';
  return loggedInUser?.role === 'client' ? '/dashboard/client' : '/dashboard/freelancer';
}

export default function AuthPage({ defaultMode = 'login' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, register, googleSignIn, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState(
    location.pathname === '/register' ? 'register' : defaultMode
  );
  const [recoveryStep, setRecoveryStep] = useState('none'); // 'none' | 'forgot' | 'reset'
  const [pendingGoogleCredential, setPendingGoogleCredential] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(
    searchParams.get('role') === 'client' ? 'client' : 'freelancer'
  );
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Password recovery state
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setMode(location.pathname === '/register' ? 'register' : 'login');
    const urlRole = searchParams.get('role');
    if (urlRole === 'client' || urlRole === 'freelancer') {
      setRole(urlRole);
    }
    setError('');
    setSuccess('');
  }, [location.pathname, searchParams]);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getRedirectTarget(location, user), { replace: true });
    }
  }, [isAuthenticated, user, navigate, location]);

  const googleClientConfigured =
    Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID) &&
    !String(import.meta.env.VITE_GOOGLE_CLIENT_ID).startsWith('your_');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (!termsAccepted) {
        setError('Please accept the Terms of Service and Privacy Policy to continue.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let loggedInUser;
      if (mode === 'login') {
        loggedInUser = await login({ email: email.trim(), password });
        setSuccess('Signed in! Redirecting...');
        showToast(`Welcome back, ${loggedInUser.name}!`, 'success');
      } else {
        loggedInUser = await register({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          termsAccepted,
        });
        setSuccess('Account created! Redirecting...');
        showToast('Account registered successfully!', 'success');
      }
      navigate(getRedirectTarget(location, loggedInUser), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setSuccess('');
    if (mode === 'register' && !termsAccepted) {
      setError('Please accept the Terms of Service and Privacy Policy first.');
      return;
    }

    setSubmitting(true);
    try {
      const selectedRole = mode === 'register' ? role : undefined;
      const loggedInUser = await googleSignIn(credentialResponse.credential, selectedRole);
      showToast(`Signed in as ${loggedInUser.name}`, 'success');
      navigate(getRedirectTarget(location, loggedInUser), { replace: true });
    } catch (err) {
      if (err?.response?.data?.needsRole) {
        setPendingGoogleCredential(credentialResponse.credential);
        setError('Welcome! Select Client or Freelancer below to complete your Google registration.');
      } else {
        setError(extractErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogleRole = async (chosenRole) => {
    if (!pendingGoogleCredential) return;
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await googleSignIn(pendingGoogleCredential, chosenRole);
      setPendingGoogleCredential('');
      showToast(`Account created as ${chosenRole}!`, 'success');
      navigate(getRedirectTarget(location, loggedInUser), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!resetEmail.trim()) {
      setError('Please enter your account email address.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await authAPI.forgotPassword({ email: resetEmail.trim() });
      setSuccess(data.message || 'Reset instructions prepared.');
      if (data.devResetToken) {
        setResetToken(data.devResetToken);
      }
      setRecoveryStep('reset');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!resetToken.trim() || newPassword.length < 6) {
      setError('Enter the reset token and a new password (min 6 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await authAPI.resetPassword({
        token: resetToken.trim(),
        newPassword,
      });
      setSuccess(data.message || 'Password reset successfully. Please sign in.');
      setRecoveryStep('none');
      setPassword('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const destinationHint = location.state?.from?.pathname;

  return (
    <section className="page-section">
      <div className="container">
        <div className="auth-split-shell">
          <aside className="auth-visual-panel">
            <div>
              <div style={{ marginBottom: 22 }}>
                <BrandLogo size={38} showTagline light />
              </div>
              <span className="eyebrow" style={{ color: '#93c5fd' }}>
                {role === 'client' ? 'Client Workspace' : 'Freelancer Workspace'}
              </span>
              <h2 style={{ margin: '10px 0 12px', fontSize: '1.75rem', lineHeight: 1.2 }}>
                {mode === 'login'
                  ? 'Welcome back to India’s Multi-Domain Marketplace'
                  : role === 'client'
                  ? 'Hire vetted specialists across 35+ Indian domains'
                  : 'Build your career with verified Indian & global clients'}
              </h2>
              <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.92rem', lineHeight: 1.6 }}>
                Transparent INR (&#8377;) budgets, milestone-tracked deliverables, real-time Socket.IO messaging, and secure resume &amp; portfolio workflows.
              </p>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', color: '#e2e8f0' }}>
                <CheckCircle2 size={16} color="#34d399" />
                <span>37+ specialized domains &amp; subdomains</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', color: '#e2e8f0' }}>
                <CheckCircle2 size={16} color="#34d399" />
                <span>Remote, Hybrid &amp; On-site opportunities across India</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', color: '#e2e8f0' }}>
                <CheckCircle2 size={16} color="#34d399" />
                <span>OpenAI scoping &amp; proposal drafting assistant</span>
              </div>
            </div>

            <div style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.12)', fontSize: '0.84rem', color: '#94a3b8' }}>
              Want to switch between Freelancer &amp; Client?{' '}
              <Link to="/get-started" state={location.state} style={{ color: '#60a5fa', fontWeight: 700 }}>
                Choose Role &rarr;
              </Link>
            </div>
          </aside>

          <div className="card" style={{ padding: 30 }}>
          {destinationHint && (
            <div className="alert alert-info" style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} />
              <span>
                Sign in or create an account to continue to <strong>{destinationHint}</strong>.
              </span>
            </div>
          )}

          {recoveryStep !== 'none' ? (
            <div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginBottom: 12, paddingLeft: 0 }}
                onClick={() => {
                  setRecoveryStep('none');
                  setError('');
                }}
              >
                <ArrowLeft size={15} /> Back to Sign In
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <KeyRound size={20} color="var(--accent)" />
                <h1 className="page-title" style={{ fontSize: '1.45rem' }}>
                  {recoveryStep === 'forgot' ? 'Recover Your Password' : 'Set a New Password'}
                </h1>
              </div>
              <p className="page-subtitle" style={{ marginBottom: 18 }}>
                {recoveryStep === 'forgot'
                  ? 'Enter your account email to generate a secure password recovery token.'
                  : 'Enter your recovery token and choose a new password.'}
              </p>

              {error && <div className="alert alert-error">{error}</div>}
              {success && <div className="alert alert-success">{success}</div>}

              {recoveryStep === 'forgot' ? (
                <form onSubmit={handleForgotPassword}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reset-email">Account Email</label>
                    <input
                      id="reset-email"
                      type="email"
                      className="form-control"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                    {submitting ? 'Preparing...' : 'Send Recovery Instructions'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reset-token">Recovery Token</label>
                    <input
                      id="reset-token"
                      type="text"
                      className="form-control mono"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste recovery token"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reset-new-pwd">New Password</label>
                    <input
                      id="reset-new-pwd"
                      type="password"
                      className="form-control"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                    {submitting ? 'Updating Password...' : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          ) : pendingGoogleCredential ? (
            <div>
              <h1 className="page-title" style={{ fontSize: '1.45rem', marginBottom: 6 }}>
                Complete Google Registration
              </h1>
              <p className="page-subtitle" style={{ marginBottom: 18 }}>
                Choose how you want to use Freelancer Hub. Existing accounts always keep their original role.
              </p>
              {error && <div className="alert alert-info">{error}</div>}
              <div className="grid-2" style={{ gap: 12 }}>
                <button
                  type="button"
                  className="card card-hover"
                  style={{ textAlign: 'left', cursor: 'pointer' }}
                  disabled={submitting}
                  onClick={() => handleCompleteGoogleRole('client')}
                >
                  <Briefcase size={20} color="var(--accent)" />
                  <div style={{ fontWeight: 700, marginTop: 8 }}>Join as Client</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)' }}>
                    Post projects, order services, and hire specialists.
                  </div>
                </button>
                <button
                  type="button"
                  className="card card-hover"
                  style={{ textAlign: 'left', cursor: 'pointer' }}
                  disabled={submitting}
                  onClick={() => handleCompleteGoogleRole('freelancer')}
                >
                  <UserCheck size={20} color="var(--teal)" />
                  <div style={{ fontWeight: 700, marginTop: 8 }}>Join as Freelancer</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)' }}>
                    Publish service packages, submit proposals, and earn.
                  </div>
                </button>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 14 }}
                onClick={() => setPendingGoogleCredential('')}
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <div style={{ textAlign: 'center', marginBottom: 22 }}>
                <h1 className="page-title" style={{ fontSize: '1.55rem' }}>
                  {mode === 'login' ? 'Welcome back to Freelancer Hub' : 'Join Freelancer Hub Free'}
                </h1>
                <p className="page-subtitle">
                  {mode === 'login'
                    ? 'Sign in to manage projects, services, messages, and milestones.'
                    : 'Choose your role and join the marketplace in under 30 seconds.'}
                </p>
              </div>

              <div className="tabs" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('login');
                    navigate('/login', { state: location.state });
                  }}
                >
                  Log In
                </button>
                <button
                  type="button"
                  className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('register');
                    navigate('/register', { state: location.state });
                  }}
                >
                  Join Free
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}
              {success && <div className="alert alert-success">{success}</div>}

              <form onSubmit={handleSubmit} noValidate>
                {mode === 'register' && (
                  <>
                    <div className="form-group">
                      <label className="form-label">I want to join as a</label>
                      <div className="grid-2" style={{ gap: 10 }}>
                        <button
                          type="button"
                          onClick={() => setRole('client')}
                          className="card"
                          style={{
                            padding: 12,
                            cursor: 'pointer',
                            textAlign: 'left',
                            borderColor: role === 'client' ? 'var(--accent)' : 'var(--border)',
                            background: role === 'client' ? 'var(--accent-soft)' : 'var(--surface)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                            <Briefcase size={16} color="var(--accent)" />
                            Client
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--slate-600)', marginTop: 3 }}>
                            Post projects &amp; hire talent
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRole('freelancer')}
                          className="card"
                          style={{
                            padding: 12,
                            cursor: 'pointer',
                            textAlign: 'left',
                            borderColor: role === 'freelancer' ? 'var(--accent)' : 'var(--border)',
                            background: role === 'freelancer' ? 'var(--accent-soft)' : 'var(--surface)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                            <UserCheck size={16} color="var(--teal)" />
                            Freelancer
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--slate-600)', marginTop: 3 }}>
                            Sell services &amp; submit bids
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="auth-name">Full Name</label>
                      <input
                        id="auth-name"
                        type="text"
                        className="form-control"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Riya Sharma"
                        required
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label className="form-label" htmlFor="auth-email">Email Address</label>
                  <input
                    id="auth-email"
                    type="email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="form-label" htmlFor="auth-password">Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRecoveryStep('forgot');
                          setResetEmail(email);
                          setError('');
                          setSuccess('');
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--accent)',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          marginBottom: 6,
                        }}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      className="form-control"
                      style={{ paddingRight: 42 }}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--slate-500)',
                        display: 'inline-flex',
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="auth-confirm-password">Confirm Password</label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      className="form-control"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      required
                    />
                  </div>
                )}

                {mode === 'register' && (
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      fontSize: '0.82rem',
                      color: 'var(--slate-600)',
                      marginBottom: 14,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      style={{ marginTop: 3 }}
                    />
                    <span>
                      I agree to the Freelancer Hub Terms of Service, Milestone Dispute Policy, and Privacy Policy.
                    </span>
                  </label>
                )}

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 4 }}
                  disabled={submitting}
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'login'
                    ? 'Log In'
                    : `Join Free as ${role === 'client' ? 'Client' : 'Freelancer'}`}
                </button>
              </form>

              <div style={{ margin: '20px 0', textAlign: 'center', position: 'relative' }}>
                <span
                  style={{
                    background: 'var(--surface)',
                    padding: '0 10px',
                    color: 'var(--slate-500)',
                    fontSize: '0.82rem',
                  }}
                >
                  OR CONTINUE WITH
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                {googleClientConfigured ? (
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => setError('Google Sign-In failed. Please try email login.')}
                    text={mode === 'register' ? 'signup_with' : 'signin_with'}
                    shape="rectangular"
                    width="320"
                  />
                ) : (
                  <div className="alert alert-info" style={{ width: '100%', marginBottom: 0, fontSize: '0.82rem' }}>
                    Google Sign-In activates automatically when <code>VITE_GOOGLE_CLIENT_ID</code> and{' '}
                    <code>GOOGLE_CLIENT_ID</code> are configured in your <code>.env</code> files.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        </div>
      </div>
    </section>
  );
}
