import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Flag,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { adminAPI, messageAPI, paymentAPI, serviceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingState';
import { extractErrorMessage, formatCurrency, getInitials } from '../utils/formatters';

export default function ServiceDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [service, setService] = useState(null);
  const [selectedTier, setSelectedTier] = useState('basic');
  const [ordering, setOrdering] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const { data } = await serviceAPI.getById(id);
        if (!cancelled) setService(data.service);
      } catch (err) {
        if (!cancelled) setError(extractErrorMessage(err, 'Service not found.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading service package..." />;
  if (error || !service) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="alert alert-error">{error || 'Service not found.'}</div>
          <Link to="/services" className="btn btn-secondary">Back to Services</Link>
        </div>
      </section>
    );
  }

  const freelancer = service.freelancerId || {};
  const availableTiers = ['basic', 'standard', 'premium'].filter((t) => service.packages?.[t]);
  const activePkg = service.packages?.[selectedTier] || service.packages?.basic;
  const isOwner = user && freelancer._id === user._id;

  const handleMessageSeller = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/services/${service._id}` } } });
      return;
    }
    try {
      const { data } = await messageAPI.startConversation({
        recipientId: freelancer._id,
        serviceId: service._id,
      });
      navigate(`/messages?conversationId=${data.conversation._id}`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateOrderIntent = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/services/${service._id}` } } });
      return;
    }
    if (user.role !== 'client') {
      showToast('Switch to a Client account to order service packages.', 'error');
      return;
    }
    setOrdering(true);
    try {
      const idempotencyKey = `svc-${service._id}-${selectedTier}-${user._id}-${Date.now()}`;
      const { data } = await paymentAPI.createIntent({
        serviceId: service._id,
        serviceTier: selectedTier,
        idempotencyKey,
      });
      showToast(
        `Invoice ${data.transaction.invoiceNumber} created (provider-ready, no real charge).`,
        'success'
      );
      navigate('/payments');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setOrdering(false);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    try {
      await adminAPI.createReport({
        targetType: 'service',
        targetId: service._id,
        reason: reportReason.trim(),
      });
      showToast('Report submitted for Trust & Safety review.', 'success');
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-accent">{service.category}</span>
              <span className="badge badge-info">{service.ordersCount || 0} orders</span>
            </div>
            <h1 className="page-title">{service.title}</h1>
          </div>
          {isAuthenticated && !isOwner && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportOpen(true)}>
              <Flag size={14} /> Report Service
            </button>
          )}
        </div>

        <div className="grid-3" style={{ alignItems: 'start' }}>
          {/* Main Content */}
          <div className="span-2-desktop" style={{ display: 'grid', gap: 22 }}>
            {service.images?.[0] && (
              <div style={{ borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border)' }}>
                <img
                  src={service.images[0]}
                  alt={service.title}
                  style={{ width: '100%', maxHeight: 380, objectFit: 'cover' }}
                />
              </div>
            )}

            <div className="card">
              <h3 style={{ marginTop: 0 }}>About This Service</h3>
              <p style={{ whiteSpace: 'pre-wrap', color: 'var(--slate-600)', margin: '0 0 18px' }}>
                {service.description}
              </p>

              <h4 style={{ margin: '0 0 10px', fontSize: '0.95rem' }}>Tools &amp; Skills Included</h4>
              <div className="skill-list">
                {(service.skills || []).map((sk) => (
                  <span key={sk} className="skill-chip">{sk}</span>
                ))}
              </div>
            </div>

            {/* Seller Card */}
            <div className="card">
              <h3 style={{ marginTop: 0 }}>About the Specialist</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  {freelancer.profileImage ? (
                    <img src={freelancer.profileImage} alt={freelancer.name} className="avatar" />
                  ) : (
                    <div className="avatar">{getInitials(freelancer.name)}</div>
                  )}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Link to={`/freelancers/${freelancer._id}`} style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                        {freelancer.name}
                      </Link>
                      {freelancer.isVerified && <ShieldCheck size={15} color="var(--teal)" />}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--slate-600)' }}>
                      {freelancer.title || 'Freelancer'} &bull;{' '}
                      <Star size={13} fill="#f59e0b" color="#f59e0b" style={{ verticalAlign: 'middle' }} />{' '}
                      {service.freelancerStats?.averageRating || 'New'} ({service.freelancerStats?.totalReviews || 0} reviews)
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link to={`/freelancers/${freelancer._id}`} className="btn btn-secondary btn-sm">
                    View Full Profile
                  </Link>
                  {!isOwner && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleMessageSeller}>
                      <MessageSquare size={14} /> Message
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Package Selector */}
          <div className="card" style={{ position: 'sticky', top: 88 }}>
            <div className="tabs" style={{ marginBottom: 16 }}>
              {availableTiers.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  className={`tab-btn ${selectedTier === tier ? 'active' : ''}`}
                  style={{ flex: 1, textTransform: 'capitalize' }}
                  onClick={() => setSelectedTier(tier)}
                >
                  {tier}
                </button>
              ))}
            </div>

            {activePkg && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{activePkg.title}</h3>
                  <strong className="mono" style={{ fontSize: '1.45rem', color: 'var(--ink-900)' }}>
                    {formatCurrency(activePkg.price)}
                  </strong>
                </div>

                {activePkg.description && (
                  <p style={{ fontSize: '0.88rem', color: 'var(--slate-600)', margin: '0 0 14px' }}>
                    {activePkg.description}
                  </p>
                )}

                <div style={{ display: 'flex', gap: 16, fontSize: '0.84rem', fontWeight: 600, marginBottom: 14, color: 'var(--ink-800)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={15} color="var(--accent)" />
                    {activePkg.deliveryDays} day{activePkg.deliveryDays > 1 ? 's' : ''} delivery
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <RefreshCw size={15} color="var(--teal)" />
                    {activePkg.revisions} revision{activePkg.revisions !== 1 ? 's' : ''}
                  </span>
                </div>

                {activePkg.inclusions?.length > 0 && (
                  <ul style={{ margin: '0 0 18px', paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 7 }}>
                    {activePkg.inclusions.map((inc) => (
                      <li key={inc} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', color: 'var(--slate-600)' }}>
                        <CheckCircle2 size={15} color="var(--teal)" />
                        {inc}
                      </li>
                    ))}
                  </ul>
                )}

                {!isOwner && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={ordering}
                      onClick={handleCreateOrderIntent}
                    >
                      <CreditCard size={16} />
                      {ordering ? 'Creating Invoice Intent...' : `Order ${selectedTier.toUpperCase()} (${formatCurrency(activePkg.price)})`}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={handleMessageSeller}>
                      <MessageSquare size={16} /> Contact Seller First
                    </button>
                    <p className="form-hint" style={{ margin: 0, textAlign: 'center' }}>
                      Provider-ready invoice intent: no live card charge is processed until a payment gateway is connected.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {reportOpen && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <h3 style={{ marginTop: 0 }}>Report Service Listing</h3>
              <form onSubmit={handleReport}>
                <div className="form-group">
                  <label className="form-label">Reason for Report</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Describe policy violations, misleading claims, or spam..."
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setReportOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-danger">Submit Report</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
