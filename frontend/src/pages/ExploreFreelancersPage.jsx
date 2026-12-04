import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search, Users } from 'lucide-react';
import { userAPI } from '../services/api';
import { AVAILABILITY_OPTIONS, EXPERIENCE_LEVELS, PROJECT_CATEGORIES } from '../utils/constants';
import FreelancerCard from '../components/FreelancerCard';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';

export default function ExploreFreelancersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [skill, setSkill] = useState(searchParams.get('skill') || '');
  const [minRate, setMinRate] = useState('');
  const [maxRate, setMaxRate] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('All');
  const [availability, setAvailability] = useState('All');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState('rating');
  const [page, setPage] = useState(1);

  const [freelancers, setFreelancers] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFreelancers = useCallback(
    async (targetPage = page, overrides = null) => {
      setLoading(true);
      setError('');
      try {
        const params = overrides || {
          q: q.trim(),
          category,
          skill: skill.trim(),
          minRate,
          maxRate,
          experienceLevel,
          availability,
          minRating,
          sort,
          page: targetPage,
          limit: 9,
        };
        const { data } = await userAPI.listFreelancers(params);
        setFreelancers(data.freelancers || []);
        setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
      } catch {
        setError('Failed to load freelancer profiles. Please check your connection and try again.');
      } finally {
        setLoading(false);
      }
    },
    [q, category, skill, minRate, maxRate, experienceLevel, availability, minRating, sort, page]
  );

  useEffect(() => {
    loadFreelancers(page);
  }, [category, experienceLevel, availability, sort, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    const params = {};
    if (q.trim()) params.q = q.trim();
    if (category !== 'All') params.category = category;
    if (skill.trim()) params.skill = skill.trim();
    setSearchParams(params);
    loadFreelancers(1);
  };

  const handleReset = () => {
    setQ('');
    setCategory('All');
    setSkill('');
    setMinRate('');
    setMaxRate('');
    setExperienceLevel('All');
    setAvailability('All');
    setMinRating('');
    setSort('rating');
    setPage(1);
    setSearchParams({});
    loadFreelancers(1, {
      q: '',
      category: 'All',
      skill: '',
      minRate: '',
      maxRate: '',
      experienceLevel: 'All',
      availability: 'All',
      minRating: '',
      sort: 'rating',
      page: 1,
      limit: 9,
    });
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">Talent Directory</span>
            <h1 className="page-title">Discover Freelancers</h1>
            <p className="page-subtitle">
              Filter specialists by category, skill, hourly rate, experience level, availability, and rating.
            </p>
          </div>
          <span className="badge badge-accent">{pagination.total} professionals</span>
        </div>

        <form className="card" style={{ marginBottom: 24 }} onSubmit={handleSubmit}>
          <div className="grid-4" style={{ gap: 14, marginBottom: 14 }}>
            <div>
              <label className="form-label" htmlFor="talent-q">Name, Role, or Bio</label>
              <input
                id="talent-q"
                type="text"
                className="form-control"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. Full-Stack, BI, Designer..."
              />
            </div>
            <div>
              <label className="form-label" htmlFor="talent-cat">Category</label>
              <select
                id="talent-cat"
                className="form-control"
                value={category}
                onChange={(e) => {
                  setPage(1);
                  setCategory(e.target.value);
                }}
              >
                <option value="All">All Categories</option>
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="talent-skill">Skills</label>
              <input
                id="talent-skill"
                type="text"
                className="form-control"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                placeholder="React, SQL, Figma"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="talent-avail">Availability</label>
              <select
                id="talent-avail"
                className="form-control"
                value={availability}
                onChange={(e) => {
                  setPage(1);
                  setAvailability(e.target.value);
                }}
              >
                <option value="All">Any Availability</option>
                {AVAILABILITY_OPTIONS.map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid-4" style={{ gap: 14, alignItems: 'end' }}>
            <div>
              <label className="form-label" htmlFor="talent-exp">Experience</label>
              <select
                id="talent-exp"
                className="form-control"
                value={experienceLevel}
                onChange={(e) => {
                  setPage(1);
                  setExperienceLevel(e.target.value);
                }}
              >
                <option value="All">All Levels</option>
                {EXPERIENCE_LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="form-label" htmlFor="talent-min">Min $/hr</label>
                <input
                  id="talent-min"
                  type="number"
                  min="0"
                  className="form-control"
                  value={minRate}
                  onChange={(e) => setMinRate(e.target.value)}
                  placeholder="20"
                />
              </div>
              <div>
                <label className="form-label" htmlFor="talent-max">Max $/hr</label>
                <input
                  id="talent-max"
                  type="number"
                  min="0"
                  className="form-control"
                  value={maxRate}
                  onChange={(e) => setMaxRate(e.target.value)}
                  placeholder="120"
                />
              </div>
            </div>
            <div>
              <label className="form-label" htmlFor="talent-rating">Min Rating</label>
              <select
                id="talent-rating"
                className="form-control"
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
              >
                <option value="">Any Rating</option>
                <option value="4">4.0★ &amp; up</option>
                <option value="4.5">4.5★ &amp; up</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <select
                className="form-control"
                value={sort}
                onChange={(e) => {
                  setPage(1);
                  setSort(e.target.value);
                }}
                aria-label="Sort freelancers"
              >
                <option value="rating">Top Rated</option>
                <option value="completed">Most Completed</option>
                <option value="rate_low">Rate: Low to High</option>
                <option value="rate_high">Rate: High to Low</option>
                <option value="newest">Newest</option>
              </select>
              <button type="submit" className="btn btn-primary" title="Apply filters">
                <Filter size={15} />
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleReset} title="Reset">
                <RotateCcw size={15} />
              </button>
            </div>
          </div>
        </form>

        {loading ? (
          <LoadingSpinner label="Loading freelancers..." />
        ) : error ? (
          <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span>{error}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadFreelancers(page)}>
              Retry
            </button>
          </div>
        ) : freelancers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No freelancers matched your search"
            description="Try broadening your filters or clearing your search criteria."
            action={
              <button type="button" className="btn btn-primary" onClick={handleReset}>
                <Search size={15} /> Show All Freelancers
              </button>
            }
          />
        ) : (
          <>
            <div className="grid-3">
              {freelancers.map((f) => (
                <FreelancerCard key={f._id} freelancer={f} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 32 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span style={{ fontSize: '0.9rem', color: 'var(--slate-600)' }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
