import { Link } from 'react-router-dom';
import { Bookmark, Calendar, Clock, IndianRupee, MapPin, ShieldCheck, Users } from 'lucide-react';
import { formatCurrency, formatDate, getStatusBadgeClass } from '../utils/formatters';

export default function ProjectCard({ project, isSaved = false, onToggleSave = null }) {
  const clientName =
    project.clientId?.companyName || project.clientId?.name || 'Verified Client';

  return (
    <article className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span className="badge badge-accent">{project.category}</span>
          {project.subdomain && (
            <span className="badge badge-info">{project.subdomain}</span>
          )}
          <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
            {project.paymentModel === 'hourly' ? 'Hourly' : 'Fixed'}
          </span>
          {project.isDemo && (
            <span className="demo-badge" title="Sample demonstration listing">
              Demo Listing
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={getStatusBadgeClass(project.status)}>{project.status}</span>
          {onToggleSave && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '4px 6px' }}
              onClick={() => onToggleSave(project._id)}
              title={isSaved ? 'Remove from saved' : 'Save project'}
              aria-label={isSaved ? 'Remove from saved projects' : 'Save project'}
            >
              <Bookmark
                size={16}
                fill={isSaved ? 'var(--accent)' : 'none'}
                color={isSaved ? 'var(--accent)' : 'var(--slate-500)'}
              />
            </button>
          )}
        </div>
      </div>

      <div>
        <Link
          to={`/projects/${project._id}`}
          style={{ fontWeight: 700, fontSize: '1.08rem', color: 'var(--ink-900)', display: 'block' }}
        >
          {project.title}
        </Link>
        <p
          style={{
            margin: '8px 0 0',
            color: 'var(--slate-600)',
            fontSize: '0.9rem',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {project.description}
        </p>
      </div>

      <div className="skill-list">
        {(project.requiredSkills || []).slice(0, 4).map((skill) => (
          <span key={skill} className="skill-chip">
            {skill}
          </span>
        ))}
        {(project.requiredSkills || []).length > 4 && (
          <span className="skill-chip">+{project.requiredSkills.length - 4}</span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--slate-600)' }}>
        <span className="location-pill">
          <MapPin size={13} color="var(--accent)" />
          {project.location || 'Remote (Pan-India)'}
        </span>
        {project.workArrangement && (
          <span className="badge badge-info" style={{ textTransform: 'capitalize', fontSize: '0.72rem' }}>
            {project.workArrangement === 'onsite' ? 'On-site' : project.workArrangement}
          </span>
        )}
      </div>

      <div
        style={{
          marginTop: 'auto',
          paddingTop: 12,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: '0.84rem',
          color: 'var(--slate-600)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: 'var(--ink-900)' }}>
            <IndianRupee size={14} color="var(--teal)" />
            <span className="mono">{formatCurrency(project.budget)}</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={14} />
            {project.duration}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Users size={14} />
            {project.proposalCount ?? 0} proposals
          </span>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem' }}>
          <Calendar size={13} />
          Due {formatDate(project.deadline)}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontSize: '0.82rem', color: 'var(--slate-500)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          By <strong>{clientName}</strong>
          {project.clientId?.isVerified && (
            <ShieldCheck size={14} color="var(--teal)" title="Verified Client" />
          )}
        </span>
        <Link to={`/projects/${project._id}`} className="btn btn-secondary btn-sm">
          View Details
        </Link>
      </div>
    </article>
  );
}
