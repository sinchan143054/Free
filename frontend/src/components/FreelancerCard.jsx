import { Link } from 'react-router-dom';
import { Briefcase, MapPin, ShieldCheck, Star } from 'lucide-react';
import { formatCurrency, getInitials } from '../utils/formatters';

export default function FreelancerCard({
  freelancer,
  matchScore = null,
  matchedSkills = null,
  matchReason = '',
  onInvite = null,
}) {
  return (
    <article className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {freelancer.profileImage ? (
          <img src={freelancer.profileImage} alt={freelancer.name} className="avatar" loading="lazy" />
        ) : (
          <div className="avatar">{getInitials(freelancer.name)}</div>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Link
              to={`/freelancers/${freelancer._id}`}
              style={{ fontWeight: 700, fontSize: '1.02rem', color: 'var(--ink-900)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {freelancer.name}
            </Link>
            {freelancer.isVerified && (
              <ShieldCheck size={15} color="var(--teal)" title="Verified Professional" />
            )}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--slate-600)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {freelancer.title || 'Independent Freelancer'}
          </div>
        </div>
        {matchScore !== null && (
          <span className="badge badge-success" title="Transparent skill & track-record match score">
            {matchScore}% Match
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {freelancer.primaryCategory && (
          <span className="badge badge-accent">{freelancer.primaryCategory}</span>
        )}
        {freelancer.isDemo && (
          <span className="demo-badge" title="Sample demonstration profile">
            Demo Profile
          </span>
        )}
        {freelancer.availability && (
          <span
            className={`badge ${
              freelancer.availability === 'available'
                ? 'badge-success'
                : freelancer.availability === 'busy'
                ? 'badge-warning'
                : 'badge-cancelled'
            }`}
            style={{ textTransform: 'capitalize' }}
          >
            {freelancer.availability}
          </span>
        )}
      </div>

      <p
        style={{
          margin: 0,
          fontSize: '0.88rem',
          color: 'var(--slate-600)',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {freelancer.bio || 'Ready to collaborate on client projects and service packages.'}
      </p>

      <div className="skill-list">
        {(freelancer.skills || []).slice(0, 5).map((skill) => {
          const isMatched = matchedSkills?.some(
            (m) => m.toLowerCase() === skill.toLowerCase()
          );
          return (
            <span key={skill} className={`skill-chip ${isMatched ? 'matched' : ''}`}>
              {skill}
            </span>
          );
        })}
      </div>

      {matchReason && (
        <div
          style={{
            fontSize: '0.79rem',
            color: 'var(--teal)',
            background: 'var(--teal-soft)',
            padding: '7px 10px',
            borderRadius: 8,
            fontWeight: 500,
          }}
        >
          {matchReason}
        </div>
      )}

      <div
        style={{
          marginTop: 'auto',
          paddingTop: 12,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: '0.83rem',
          color: 'var(--slate-600)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: 'var(--ink-900)' }}>
            <Star size={14} fill="#f59e0b" color="#f59e0b" />
            {freelancer.averageRating ? freelancer.averageRating.toFixed(1) : 'New'}
            {freelancer.totalReviews ? ` (${freelancer.totalReviews})` : ''}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Briefcase size={13} />
            {freelancer.completedProjects ?? freelancer.completedProjectsCount ?? 0} done
          </span>
        </div>
        {freelancer.hourlyRate > 0 && (
          <strong className="mono" style={{ color: 'var(--ink-900)' }}>
            {formatCurrency(freelancer.hourlyRate)}/hr
          </strong>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem', color: 'var(--slate-500)' }}>
          <MapPin size={13} />
          {freelancer.location || 'Remote'}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          {onInvite && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onInvite(freelancer)}
            >
              Invite
            </button>
          )}
          <Link to={`/freelancers/${freelancer._id}`} className="btn btn-secondary btn-sm">
            View Profile
          </Link>
        </div>
      </div>
    </article>
  );
}
