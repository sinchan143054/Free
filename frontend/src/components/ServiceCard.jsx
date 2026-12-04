import { Link } from 'react-router-dom';
import { Clock, ShieldCheck, Star } from 'lucide-react';
import { formatCurrency, getInitials } from '../utils/formatters';

export default function ServiceCard({ service }) {
  const freelancer = service.freelancerId || {};
  const basic = service.packages?.basic || {};
  const cover = service.images?.[0] || '';
  const rating = service.freelancerStats?.averageRating;
  const reviews = service.freelancerStats?.totalReviews || 0;

  return (
    <article className="card card-hover" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {cover ? (
        <img
          src={cover}
          alt={service.title}
          loading="lazy"
          style={{ width: '100%', height: 165, objectFit: 'cover', background: 'var(--stone)' }}
        />
      ) : (
        <div
          style={{
            height: 120,
            background: 'linear-gradient(135deg, var(--ink-900), var(--ink-700))',
            color: '#e2e8f0',
            padding: 16,
            display: 'flex',
            alignItems: 'flex-end',
            fontWeight: 700,
          }}
        >
          {service.category}
        </div>
      )}

      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 11, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {freelancer.profileImage ? (
              <img
                src={freelancer.profileImage}
                alt={freelancer.name}
                className="avatar"
                style={{ width: 28, height: 28, fontSize: '0.72rem' }}
              />
            ) : (
              <div className="avatar" style={{ width: 28, height: 28, fontSize: '0.72rem' }}>
                {getInitials(freelancer.name)}
              </div>
            )}
            <span style={{ fontSize: '0.83rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {freelancer.name || 'Freelancer'}
            </span>
            {freelancer.isVerified && <ShieldCheck size={14} color="var(--teal)" title="Verified" />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {service.isDemo && (
              <span className="demo-badge" title="Sample demonstration service">
                Demo
              </span>
            )}
            <span className="badge badge-accent">{service.category}</span>
          </div>
        </div>

        <Link
          to={`/services/${service._id}`}
          style={{ fontWeight: 700, fontSize: '0.98rem', color: 'var(--ink-900)', lineHeight: 1.35 }}
        >
          {service.title}
        </Link>

        <div className="skill-list">
          {(service.skills || []).slice(0, 3).map((sk) => (
            <span key={sk} className="skill-chip">
              {sk}
            </span>
          ))}
        </div>

        <div
          style={{
            marginTop: 'auto',
            paddingTop: 12,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.84rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--slate-600)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: 'var(--ink-900)' }}>
              <Star size={14} fill="#f59e0b" color="#f59e0b" />
              {rating ? rating.toFixed(1) : 'New'}
              {reviews ? ` (${reviews})` : ''}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} /> {basic.deliveryDays || 5}d
            </span>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--slate-500)', display: 'block' }}>
              Starting at
            </span>
            <strong className="mono" style={{ fontSize: '1.02rem', color: 'var(--ink-900)' }}>
              {formatCurrency(basic.price)}
            </strong>
          </div>
        </div>
      </div>
    </article>
  );
}
