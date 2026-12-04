import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileCheck2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { categoryAPI, projectAPI, reviewAPI, serviceAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PROJECT_CATEGORIES_META, POPULAR_SKILLS } from '../utils/constants';
import ProjectCard from '../components/ProjectCard';
import FreelancerCard from '../components/FreelancerCard';
import ServiceCard from '../components/ServiceCard';
import { LoadingSpinner } from '../components/LoadingState';

export default function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [searchType, setSearchType] = useState('services');
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState(PROJECT_CATEGORIES_META);
  const [selectedGroup, setSelectedGroup] = useState('All');
  const [featuredServices, setFeaturedServices] = useState([]);
  const [featuredProjects, setFeaturedProjects] = useState([]);
  const [topFreelancers, setTopFreelancers] = useState([]);
  const [highlightReviews, setHighlightReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadLandingData() {
      try {
        const [catRes, svcRes, projRes, freeRes, revRes] = await Promise.all([
          categoryAPI.list().catch(() => ({ data: { categories: PROJECT_CATEGORIES_META } })),
          serviceAPI.list({ limit: 6, sort: 'popular' }).catch(() => ({ data: { services: [] } })),
          projectAPI.list({ status: 'Open', limit: 3, sort: 'newest' }).catch(() => ({ data: { projects: [] } })),
          userAPI.listFreelancers({ limit: 4 }).catch(() => ({ data: { freelancers: [] } })),
          reviewAPI.highlights().catch(() => ({ data: { reviews: [] } })),
        ]);
        if (!cancelled) {
          if (catRes.data?.categories?.length) setCategories(catRes.data.categories);
          setFeaturedServices(svcRes.data?.services || []);
          setFeaturedProjects(projRes.data?.projects || []);
          setTopFreelancers(freeRes.data?.freelancers || []);
          setHighlightReviews(revRes.data?.reviews || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadLandingData();
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(() => {
    const unique = Array.from(new Set(categories.map((c) => c.group).filter(Boolean)));
    return ['All', ...unique];
  }, [categories]);

  const visibleCategories = useMemo(() => {
    if (selectedGroup === 'All') return categories;
    return categories.filter((c) => c.group === selectedGroup);
  }, [categories, selectedGroup]);

  const handleSearch = (e) => {
    e.preventDefault();
    const target =
      searchType === 'freelancers'
        ? '/freelancers'
        : searchType === 'projects'
        ? '/projects'
        : '/services';
    const query = searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : '';
    navigate(`${target}${query}`);
  };

  return (
    <div>
      {/* 1. Editorial Hero & Unified Search */}
      <section className="editorial-hero">
        <div className="container hero-bento">
          <div>
            <span className="eyebrow" style={{ color: '#93c5fd' }}>
              <Sparkles size={14} />
              India&apos;s Multi-Category Talent &amp; Service Bridge
            </span>
            <h1 className="hero-headline">
              Commission <span className="serif-italic">extraordinary</span> work across 35+ Indian domains.
            </h1>
            <p className="hero-lead">
              Connect with vetted specialists across Bengaluru, Hubballi, Mumbai, Delhi NCR,
              Hyderabad, Pune, and remote Pan-India—in engineering, design, finance, architecture,
              fashion, media, and legal services with transparent INR (&#8377;) pricing.
            </p>

            {/* 2. Search Services, Freelancers & Projects */}
            <form className="hero-search-bar" onSubmit={handleSearch}>
              <select
                value={searchType}
                onChange={(e) => setSearchType(e.target.value)}
                aria-label="Search target"
              >
                <option value="services">Services</option>
                <option value="freelancers">Freelancers</option>
                <option value="projects">Projects</option>
              </select>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchType === 'services'
                    ? 'Search service packages (e.g. Power BI, Interior 3D, GST Filing)...'
                    : searchType === 'freelancers'
                    ? 'Search Indian specialists by skill, role, or city...'
                    : 'Search open projects (e.g. React, Hubballi, Fashion Tech Pack)...'
                }
                aria-label="Search marketplace"
              />
              <button type="submit" className="btn btn-primary">
                <Search size={16} />
                Search
              </button>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {isAuthenticated ? (
                <Link
                  to={user.role === 'client' ? '/post-project' : '/projects'}
                  className="btn btn-primary"
                >
                  {user.role === 'client' ? 'Post a Custom Project' : 'Explore Open Projects'}
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link to="/get-started" className="btn btn-primary">
                    Join Free
                    <ArrowRight size={16} />
                  </Link>
                  <Link to="/login" className="btn btn-navy">
                    Log In
                  </Link>
                </>
              )}
              <Link to="/services" className="btn btn-navy">
                Browse Service Packages
              </Link>
            </div>
          </div>

          {/* Editorial Photography Mosaic */}
          <div className="hero-mosaic" aria-label="Featured marketplace domains">
            <Link to="/categories/web-development" className="mosaic-tile">
              <img
                src="https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=700&q=80"
                alt="Software and web engineering"
              />
              <div className="mosaic-caption">Web &amp; Software Engineering</div>
            </Link>
            <Link to="/categories/data-analytics" className="mosaic-tile">
              <img
                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=700&q=80"
                alt="Data analytics and BI dashboards"
              />
              <div className="mosaic-caption">Data Analytics &amp; BI</div>
            </Link>
            <Link to="/categories/ui-ux-design" className="mosaic-tile">
              <img
                src="https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=700&q=80"
                alt="UI/UX design and branding"
              />
              <div className="mosaic-caption">UI/UX Design &amp; Branding</div>
            </Link>
            <Link to="/categories/video-editing" className="mosaic-tile">
              <img
                src="https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=700&q=80"
                alt="Video editing and creative media"
              />
              <div className="mosaic-caption">Video &amp; Media Production</div>
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Profession & Category Discovery (30+ Categories) */}
      <section className="page-section">
        <div className="container">
          <div className="page-header">
            <div>
              <span className="eyebrow">35+ Specialized Domains</span>
              <h2 className="page-title">Explore Every Profession</h2>
              <p className="page-subtitle">
                Select any discipline to view curated professionals, open projects, and service packages.
              </p>
            </div>
            <Link to="/services" className="btn btn-secondary btn-sm">
              Browse All Services <ArrowRight size={14} />
            </Link>
          </div>

          <div className="tabs" role="tablist" aria-label="Filter categories by domain">
            {groups.map((grp) => (
              <button
                key={grp}
                type="button"
                role="tab"
                aria-selected={selectedGroup === grp}
                className={`tab-btn ${selectedGroup === grp ? 'active' : ''}`}
                onClick={() => setSelectedGroup(grp)}
              >
                {grp}
              </button>
            ))}
          </div>

          <div className="category-bento">
            {visibleCategories.map((cat) => (
              <Link
                key={cat.slug}
                to={`/categories/${cat.slug}`}
                className="category-tile"
              >
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    loading="lazy"
                    className="category-tile-img"
                  />
                )}
                <div className="category-tile-body">
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--ink-900)' }}>
                    {cat.name}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--slate-600)', flex: 1 }}>
                    {cat.description}
                  </p>
                  {Array.isArray(cat.subdomains) && cat.subdomains.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {cat.subdomains.slice(0, 3).map((sub) => (
                        <span
                          key={sub.slug || sub.name}
                          style={{
                            fontSize: '0.68rem',
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: 'var(--stone)',
                            color: 'var(--ink-700)',
                            fontWeight: 600,
                          }}
                        >
                          {sub.name}
                        </span>
                      ))}
                      {cat.subdomains.length > 3 && (
                        <span style={{ fontSize: '0.68rem', color: 'var(--slate-500)', padding: '2px 4px' }}>
                          +{cat.subdomains.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '0.75rem', color: 'var(--slate-500)' }}>
                    <span>{cat.openProjectsCount ?? 0} projects</span>
                    <span>{cat.publishedServicesCount ?? 0} services</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Skills Strip */}
      <section className="page-section" style={{ paddingTop: 0, paddingBottom: 28 }}>
        <div className="container">
          <div className="card" style={{ padding: '22px 24px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
              <div>
                <span className="eyebrow">In-Demand Across India</span>
                <h3 style={{ margin: '4px 0 0', fontSize: '1.15rem' }}>Popular Skills</h3>
              </div>
              <Link to="/projects" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent)' }}>
                Explore all open projects &rarr;
              </Link>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {POPULAR_SKILLS.map((skill) => (
                <Link
                  key={skill}
                  to={`/projects?skills=${encodeURIComponent(skill)}`}
                  className="subdomain-chip"
                >
                  {skill}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Professional Services */}
      <section className="editorial-band">
        <div className="container">
          <div className="page-header">
            <div>
              <span className="eyebrow">Fixed-Scope Packages</span>
              <h2 className="page-title">Featured Professional Services</h2>
              <p className="page-subtitle">
                Transparent Basic, Standard, and Premium packages with clear delivery timelines.
              </p>
            </div>
            <Link to="/services" className="btn btn-dark btn-sm">
              Explore Service Marketplace <ArrowRight size={14} />
            </Link>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading service packages..." />
          ) : featuredServices.length === 0 ? (
            <div className="card center-state">
              <p style={{ margin: 0, color: 'var(--slate-600)' }}>
                No published services yet. Freelancers can publish 3-tier packages from their workspace.
              </p>
            </div>
          ) : (
            <div className="grid-3">
              {featuredServices.map((svc) => (
                <ServiceCard key={svc._id} service={svc} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Featured Freelancers */}
      <section className="page-section" style={{ paddingBottom: 32 }}>
        <div className="container">
          <div className="page-header">
            <div>
              <span className="eyebrow">Vetted Specialists</span>
              <h2 className="page-title">Featured Freelancers</h2>
              <p className="page-subtitle">
                Explore portfolios, verified credentials, hourly rates, and real client reviews.
              </p>
            </div>
            <Link to="/freelancers" className="btn btn-secondary btn-sm">
              Discover All Talent <ArrowRight size={14} />
            </Link>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading featured talent..." />
          ) : topFreelancers.length === 0 ? (
            <div className="card center-state">
              <p style={{ margin: 0, color: 'var(--slate-600)' }}>
                No freelancer profiles yet. Join as a freelancer to showcase your portfolio.
              </p>
            </div>
          ) : (
            <div className="grid-2">
              {topFreelancers.map((f) => (
                <FreelancerCard key={f._id} freelancer={f} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Open Projects */}
      <section className="page-section" style={{ paddingTop: 12 }}>
        <div className="container">
          <div className="page-header">
            <div>
              <span className="eyebrow">Active Briefs</span>
              <h2 className="page-title">Latest Open Projects</h2>
              <p className="page-subtitle">Live client opportunities ready for tailored proposals.</p>
            </div>
            <Link to="/projects" className="btn btn-secondary btn-sm">
              Browse All Projects <ArrowRight size={14} />
            </Link>
          </div>
          {loading ? (
            <LoadingSpinner label="Loading open projects..." />
          ) : featuredProjects.length === 0 ? (
            <div className="card center-state">
              <p style={{ margin: 0, color: 'var(--slate-600)' }}>
                No open projects yet. Post a project to receive proposals.
              </p>
            </div>
          ) : (
            <div className="grid-3">
              {featuredProjects.map((project) => (
                <ProjectCard key={project._id} project={project} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6 & 7. How Hiring Works & How Freelancing Works */}
      <section className="editorial-band-white">
        <div className="container">
          <div className="bento-asym">
            <div className="bento-panel-stone">
              <span className="eyebrow">For Businesses &amp; Clients</span>
              <h2 style={{ margin: '8px 0 18px', fontSize: '1.55rem' }}>How Hiring Works</h2>
              <div style={{ display: 'grid', gap: 14 }}>
                <div className="card" style={{ padding: 16 }}>
                  <strong>1. Scope or Select a Service</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                    Post a milestone-structured brief with OpenAI scoping assistance, or pick a fixed-price service tier.
                  </p>
                </div>
                <div className="card" style={{ padding: 16 }}>
                  <strong>2. Compare, Shortlist &amp; Confirm</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                    Inspect transparent skill-match explanations, shortlist candidates, message directly, and lock contract terms.
                  </p>
                </div>
                <div className="card" style={{ padding: 16 }}>
                  <strong>3. Review Deliverables &amp; Release</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                    Approve milestones or request revisions with a full audit trail, then publish verified client reviews.
                  </p>
                </div>
              </div>
            </div>

            <div className="bento-panel-ink">
              <span className="eyebrow" style={{ color: '#93c5fd' }}>For Independent Professionals</span>
              <h2 style={{ margin: '8px 0 18px', fontSize: '1.55rem' }}>How Freelancing Works</h2>
              <div style={{ display: 'grid', gap: 14 }}>
                <div style={{ padding: 16, borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <strong>1. Craft Your Portfolio &amp; Service Packages</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#cbd5e1' }}>
                    Showcase verified skills, case studies, education, and 3-tier service packages with custom pricing.
                  </p>
                </div>
                <div style={{ padding: 16, borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <strong>2. Win Proposals with Structured Milestones</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#cbd5e1' }}>
                    Filter high-fit briefs, refine cover letters with OpenAI assistance, and negotiate directly in real time.
                  </p>
                </div>
                <div style={{ padding: 16, borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <strong>3. Deliver Work &amp; Build Reputation</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#cbd5e1' }}>
                    Submit milestone deliverables, track invoices and net earnings, and grow your verified client rating.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Client Success Stories (ONLY rendered when genuine database reviews exist) */}
      {highlightReviews.length > 0 && (
        <section className="page-section" style={{ paddingBottom: 24 }}>
          <div className="container">
            <div className="page-header">
              <div>
                <span className="eyebrow">Verified Outcomes</span>
                <h2 className="page-title">Client Success Stories</h2>
                <p className="page-subtitle">
                  Genuine reviews published by clients upon completing marketplace engagements.
                </p>
              </div>
            </div>

            <div className="grid-3">
              {highlightReviews.map((rev) => (
                <article key={rev._id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'inline-flex', gap: 3 }}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={15}
                          fill={s <= rev.rating ? '#f59e0b' : 'none'}
                          color={s <= rev.rating ? '#f59e0b' : '#cbd5e1'}
                        />
                      ))}
                    </div>
                    <span className="badge badge-accent">{rev.projectId?.category || 'Completed'}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--ink-800)', lineHeight: 1.6 }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: '0.82rem', color: 'var(--slate-600)' }}>
                    <strong>{rev.clientId?.companyName || rev.clientId?.name}</strong>
                    {rev.freelancerId?.name ? ` on working with ${rev.freelancerId.name}` : ''}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 9. Platform Trust & Safety */}
      <section className="page-section">
        <div className="container">
          <div className="page-header">
            <div>
              <span className="eyebrow">Commercial-Grade Governance</span>
              <h2 className="page-title">Trust, Security &amp; Milestone Integrity</h2>
            </div>
          </div>

          <div className="grid-3" style={{ marginBottom: 40 }}>
            <div className="bento-panel">
              <ShieldCheck size={24} color="var(--teal)" />
              <h3 style={{ margin: '12px 0 6px', fontSize: '1.05rem' }}>Role-Based Access &amp; Privacy</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                JWT + Google OAuth authentication, rate-limited auth endpoints, participant-only messaging, and privacy-aware public profiles.
              </p>
            </div>
            <div className="bento-panel">
              <FileCheck2 size={24} color="var(--accent)" />
              <h3 style={{ margin: '12px 0 6px', fontSize: '1.05rem' }}>Validated State &amp; Audit Trails</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                Every contract confirmation, milestone submission, revision request, and dispute resolution is recorded in an immutable project audit log.
              </p>
            </div>
            <div className="bento-panel">
              <Lock size={24} color="var(--amber)" />
              <h3 style={{ margin: '12px 0 6px', fontSize: '1.05rem' }}>Provider-Ready Financial Ledger</h3>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--slate-600)' }}>
                Idempotent payment intents, transparent 10% platform fee calculation, and invoice tracking—zero card data stored locally.
              </p>
            </div>
          </div>

          {/* 10. Clear Registration CTAs */}
          <div className="bento-panel-ink" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: '1.6rem' }}>
                Ready to launch your next engagement?
              </h2>
              <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.95rem' }}>
                Join free as a Client or Freelancer and start collaborating today.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/get-started" className="btn btn-primary">
                <CheckCircle2 size={16} />
                Join Free
              </Link>
              <Link to="/login" className="btn btn-navy">
                Log In
              </Link>
              <Link to="/projects" className="btn btn-navy">
                <Award size={16} />
                Explore Projects
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
