import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Briefcase, Layers, Users } from 'lucide-react';
import { categoryAPI, projectAPI, serviceAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PROJECT_CATEGORIES_META } from '../utils/constants';
import { LoadingSpinner } from '../components/LoadingState';
import ProjectCard from '../components/ProjectCard';
import ServiceCard from '../components/ServiceCard';
import FreelancerCard from '../components/FreelancerCard';
import { extractErrorMessage } from '../utils/formatters';

export default function CategoryPage() {
  const { slug } = useParams();
  const { user, isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState(null);
  const [selectedSubdomain, setSelectedSubdomain] = useState('All');
  const [projects, setProjects] = useState([]);
  const [services, setServices] = useState([]);
  const [freelancers, setFreelancers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    async function loadCategory() {
      setLoading(true);
      setError('');
      setSelectedSubdomain('All');
      try {
        if (isAuthenticated) {
          const { data } = await categoryAPI.getBySlug(slug);
          if (!cancelled) {
            setCategory(data.category);
            setProjects(data.projects || []);
            setServices(data.services || []);
            setFreelancers(data.freelancers || []);
          }
        } else {
          const catsRes = await categoryAPI.list().catch(() => ({ data: { categories: PROJECT_CATEGORIES_META } }));
          const list = catsRes.data?.categories?.length ? catsRes.data.categories : PROJECT_CATEGORIES_META;
          const found = list.find((c) => c.slug === slug) || PROJECT_CATEGORIES_META.find((c) => c.slug === slug);
          if (!found) {
            if (!cancelled) setError('Category not found.');
            return;
          }
          const [projRes, svcRes, freeRes] = await Promise.all([
            projectAPI.list({ category: found.name, status: 'Open', limit: 12 }).catch(() => ({ data: { projects: [] } })),
            serviceAPI.list({ category: found.name, limit: 9 }).catch(() => ({ data: { services: [] } })),
            userAPI.listFreelancers({ category: found.name, limit: 9 }).catch(() => ({ data: { freelancers: [] } })),
          ]);
          if (!cancelled) {
            setCategory(found);
            setProjects(projRes.data?.projects || []);
            setServices(svcRes.data?.services || []);
            setFreelancers(freeRes.data?.freelancers || []);
          }
        }
      } catch (err) {
        if (!cancelled) setError(extractErrorMessage(err, 'Category not found.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadCategory();
    return () => {
      cancelled = true;
    };
  }, [slug, isAuthenticated]);

  if (loading) return <LoadingSpinner label="Loading category workspace..." />;
  if (error || !category) {
    return (
      <section className="page-section">
        <div className="container">
          <div className="alert alert-error">{error || 'Category not found.'}</div>
          <Link to="/" className="btn btn-secondary">Back to Marketplace</Link>
        </div>
      </section>
    );
  }

  return (
    <div>
      <section className="editorial-hero" style={{ padding: '48px 0' }}>
        <div className="container bento-asym" style={{ alignItems: 'center' }}>
          <div>
            <span className="eyebrow" style={{ color: '#93c5fd' }}>{category.group}</span>
            <h1 className="hero-headline" style={{ fontSize: 'clamp(1.9rem, 3.5vw, 2.8rem)' }}>
              {category.name}
            </h1>
            <p className="hero-lead" style={{ marginBottom: 18 }}>
              {category.description}
            </p>
            {Array.isArray(category.subdomains) && category.subdomains.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: '0.76rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: '#93c5fd', fontWeight: 700, marginBottom: 8 }}>
                  Subdomains in {category.name}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setSelectedSubdomain('All')}
                    className="skill-chip"
                    style={{
                      background: selectedSubdomain === 'All' ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
                      color: '#fff',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    All Subdomains
                  </button>
                  {category.subdomains.map((sub) => (
                    <button
                      key={sub.slug || sub.name}
                      type="button"
                      onClick={() => setSelectedSubdomain(sub.name)}
                      className="skill-chip"
                      style={{
                        background: selectedSubdomain === sub.name ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
                        color: '#fff',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      {sub.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="skill-list" style={{ marginBottom: 22 }}>
              {(category.suggestedSkills || []).map((sk) => (
                <Link
                  key={sk}
                  to={`/projects?category=${encodeURIComponent(category.name)}&skills=${encodeURIComponent(sk)}`}
                  className="skill-chip"
                  style={{ background: 'rgba(255,255,255,0.12)', color: '#fff' }}
                >
                  {sk}
                </Link>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {user?.role === 'client' && (
                <Link to={`/post-project?category=${encodeURIComponent(category.name)}`} className="btn btn-primary">
                  Post a {category.name} Project <ArrowRight size={15} />
                </Link>
              )}
              <Link to={`/services?category=${encodeURIComponent(category.name)}`} className="btn btn-navy">
                Filter Services
              </Link>
              <Link to={`/freelancers?category=${encodeURIComponent(category.name)}`} className="btn btn-navy">
                Filter Talent
              </Link>
            </div>
          </div>

          {category.imageUrl && (
            <div style={{ borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.14)' }}>
              <img
                src={category.imageUrl}
                alt={category.name}
                style={{ width: '100%', height: 260, objectFit: 'cover' }}
              />
            </div>
          )}
        </div>
      </section>

      <section className="page-section">
        <div className="container" style={{ display: 'grid', gap: 44 }}>
          {/* Services */}
          <div>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h2 className="page-title" style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Layers size={20} color="var(--accent)" />
                Published Service Packages ({services.length})
              </h2>
              <Link to={`/services?category=${encodeURIComponent(category.name)}`} className="btn btn-secondary btn-sm">
                View All Services
              </Link>
            </div>
            {services.length === 0 ? (
              <div className="card">
                <p style={{ margin: 0, color: 'var(--slate-600)' }}>
                  No published service packages in {category.name} yet.
                </p>
              </div>
            ) : (
              <div className="grid-3">
                {services.map((svc) => (
                  <ServiceCard key={svc._id} service={svc} />
                ))}
              </div>
            )}
          </div>

          {/* Specialists */}
          <div>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h2 className="page-title" style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={20} color="var(--teal)" />
                Specialized Freelancers ({freelancers.length})
              </h2>
              <Link to={`/freelancers?category=${encodeURIComponent(category.name)}`} className="btn btn-secondary btn-sm">
                View All Talent
              </Link>
            </div>
            {freelancers.length === 0 ? (
              <div className="card">
                <p style={{ margin: 0, color: 'var(--slate-600)' }}>
                  No specialists listed in {category.name} yet.
                </p>
              </div>
            ) : (
              <div className="grid-3">
                {freelancers.map((f) => (
                  <FreelancerCard key={f._id} freelancer={f} />
                ))}
              </div>
            )}
          </div>

          {/* Open Projects */}
          <div>
            <div className="page-header" style={{ marginBottom: 16 }}>
              <h2 className="page-title" style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Briefcase size={20} color="var(--accent)" />
                Open Projects ({projects.length})
              </h2>
              <Link to={`/projects?category=${encodeURIComponent(category.name)}`} className="btn btn-secondary btn-sm">
                View All Projects
              </Link>
            </div>
            {(() => {
              const filtered =
                selectedSubdomain === 'All'
                  ? projects
                  : projects.filter(
                      (p) => !p.subdomain || p.subdomain.toLowerCase() === selectedSubdomain.toLowerCase()
                    );
              return filtered;
            })().length === 0 ? (
              <div className="card">
                <p style={{ margin: 0, color: 'var(--slate-600)' }}>
                  No open projects in {category.name} right now.
                </p>
              </div>
            ) : (
              <div className="grid-3">
                {projects.map((proj) => (
                  <ProjectCard key={proj._id} project={proj} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
