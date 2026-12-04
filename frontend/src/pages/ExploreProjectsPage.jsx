import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, Filter, FolderSearch, RotateCcw, Search } from 'lucide-react';
import { projectAPI, userAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EXPERIENCE_LEVELS, INDIAN_LOCATIONS, PROJECT_CATEGORIES, PROJECT_CATEGORIES_META, PROJECT_STATUSES, WORK_ARRANGEMENTS } from '../utils/constants';
import ProjectCard from '../components/ProjectCard';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import { extractErrorMessage } from '../utils/formatters';

export default function ExploreProjectsPage() {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [subdomain, setSubdomain] = useState(searchParams.get('subdomain') || 'All');
  const [locationFilter, setLocationFilter] = useState(searchParams.get('location') || 'All');
  const [workArrangement, setWorkArrangement] = useState(searchParams.get('workArrangement') || 'All');
  const [skills, setSkills] = useState(searchParams.get('skills') || '');
  const [minBudget, setMinBudget] = useState(searchParams.get('minBudget') || '');
  const [maxBudget, setMaxBudget] = useState(searchParams.get('maxBudget') || '');
  const [experienceLevel, setExperienceLevel] = useState('All');
  const [paymentModel, setPaymentModel] = useState('All');
  const [status, setStatus] = useState(searchParams.get('status') || 'All');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [savedOnly, setSavedOnly] = useState(false);

  const [projects, setProjects] = useState([]);
  const [savedIds, setSavedIds] = useState(new Set());
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'freelancer') return;
    userAPI
      .getSavedProjects()
      .then((res) => {
        setSavedIds(new Set((res.data.projects || []).map((p) => p._id)));
      })
      .catch(() => {});
  }, [isAuthenticated, user]);

  const fetchProjects = useCallback(
    async (targetPage = page, overrides = null) => {
      setLoading(true);
      setError('');
      try {
        if (savedOnly && isAuthenticated && !overrides) {
          const { data } = await userAPI.getSavedProjects();
          setProjects(data.projects || []);
          setPagination({ total: (data.projects || []).length, page: 1, totalPages: 1 });
        } else {
          const params = overrides || {
            q: q.trim(),
            category,
            subdomain,
            location: locationFilter,
            workArrangement,
            skills: skills.trim(),
            minBudget,
            maxBudget,
            experienceLevel,
            paymentModel,
            status,
            sort,
            page: targetPage,
            limit: 9,
          };
          const { data } = await projectAPI.list(params);
          setProjects(data.projects || []);
          setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
        }
      } catch {
        setError('Failed to load projects. Please check your connection and try again.');
      } finally {
        setLoading(false);
      }
    },
    [q, category, subdomain, locationFilter, workArrangement, skills, minBudget, maxBudget, experienceLevel, paymentModel, status, sort, page, savedOnly, isAuthenticated]
  );

  useEffect(() => {
    fetchProjects(page);
  }, [category, subdomain, locationFilter, workArrangement, experienceLevel, paymentModel, status, sort, page, savedOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleSave = async (projectId) => {
    try {
      const { data } = await userAPI.toggleSavedProject(projectId);
      setSavedIds(new Set((data.savedProjects || []).map(String)));
      showToast(data.message, 'info');
      if (savedOnly) fetchProjects(1);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    const params = {};
    if (q.trim()) params.q = q.trim();
    if (category !== 'All') params.category = category;
    if (skills.trim()) params.skills = skills.trim();
    if (status !== 'All') params.status = status;
    setSearchParams(params);
    fetchProjects(1);
  };

  const handleReset = () => {
    setQ('');
    setCategory('All');
    setSubdomain('All');
    setLocationFilter('All');
    setWorkArrangement('All');
    setSkills('');
    setMinBudget('');
    setMaxBudget('');
    setExperienceLevel('All');
    setPaymentModel('All');
    setStatus('All');
    setSort('newest');
    setSavedOnly(false);
    setPage(1);
    setSearchParams({});
    fetchProjects(1, {
      q: '',
      category: 'All',
      subdomain: 'All',
      location: 'All',
      workArrangement: 'All',
      skills: '',
      minBudget: '',
      maxBudget: '',
      experienceLevel: 'All',
      paymentModel: 'All',
      status: 'All',
      sort: 'newest',
      page: 1,
      limit: 9,
    });
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">Active Briefs</span>
            <h1 className="page-title">Explore Projects</h1>
            <p className="page-subtitle">
              Discover opportunities across 30+ categories—filter by skills, budget, experience, and payment model.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {user?.role === 'freelancer' && (
              <button
                type="button"
                className={`btn btn-sm ${savedOnly ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setSavedOnly((prev) => !prev)}
              >
                <Bookmark size={14} /> Saved ({savedIds.size})
              </button>
            )}
            <span className="badge badge-accent">{pagination.total} projects found</span>
          </div>
        </div>

        <form className="card" style={{ marginBottom: 24 }} onSubmit={handleApplyFilters}>
          <div className="grid-4" style={{ gap: 14, marginBottom: 14 }}>
            <div>
              <label className="form-label" htmlFor="filter-q">Search Title or Keyword</label>
              <input
                id="filter-q"
                type="text"
                className="form-control"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. React dashboard..."
              />
            </div>

            <div>
              <label className="form-label" htmlFor="filter-category">Domain</label>
              <select
                id="filter-category"
                className="form-control"
                value={category}
                onChange={(e) => {
                  setPage(1);
                  setCategory(e.target.value);
                  setSubdomain('All');
                }}
              >
                <option value="All">All Domains</option>
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label" htmlFor="filter-subdomain">Subdomain</label>
              <select
                id="filter-subdomain"
                className="form-control"
                value={subdomain}
                onChange={(e) => {
                  setPage(1);
                  setSubdomain(e.target.value);
                }}
                disabled={category === 'All'}
              >
                <option value="All">All Subdomains</option>
                {(PROJECT_CATEGORIES_META.find((m) => m.name === category)?.subdomains || []).map((sub) => (
                  <option key={sub.slug} value={sub.name}>{sub.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label" htmlFor="filter-location">Indian Location</label>
              <select
                id="filter-location"
                className="form-control"
                value={locationFilter}
                onChange={(e) => {
                  setPage(1);
                  setLocationFilter(e.target.value);
                }}
              >
                <option value="All">All Locations</option>
                {INDIAN_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label" htmlFor="filter-arrangement">Work Arrangement</label>
              <select
                id="filter-arrangement"
                className="form-control"
                value={workArrangement}
                onChange={(e) => {
                  setPage(1);
                  setWorkArrangement(e.target.value);
                }}
              >
                <option value="All">All Arrangements</option>
                {WORK_ARRANGEMENTS.map((w) => (
                  <option key={w.value} value={w.value}>{w.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label" htmlFor="filter-skills">Required Skills</label>
              <input
                id="filter-skills"
                type="text"
                className="form-control"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="React, GST, Figma"
              />
            </div>

            <div>
              <label className="form-label" htmlFor="filter-exp">Experience Level</label>
              <select
                id="filter-exp"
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
          </div>

          <div className="grid-4" style={{ gap: 14, alignItems: 'end' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="form-label" htmlFor="filter-min">Min (&#8377;)</label>
                <input
                  id="filter-min"
                  type="number"
                  min="0"
                  className="form-control"
                  value={minBudget}
                  onChange={(e) => setMinBudget(e.target.value)}
                  placeholder="5000"
                />
              </div>
              <div>
                <label className="form-label" htmlFor="filter-max">Max (&#8377;)</label>
                <input
                  id="filter-max"
                  type="number"
                  min="0"
                  className="form-control"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                  placeholder="5000"
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="filter-model">Payment Type</label>
              <select
                id="filter-model"
                className="form-control"
                value={paymentModel}
                onChange={(e) => {
                  setPage(1);
                  setPaymentModel(e.target.value);
                }}
              >
                <option value="All">Fixed &amp; Hourly</option>
                <option value="fixed">Fixed Price</option>
                <option value="hourly">Hourly</option>
              </select>
            </div>

            <div>
              <label className="form-label" htmlFor="filter-status">Status</label>
              <select
                id="filter-status"
                className="form-control"
                value={status}
                onChange={(e) => {
                  setPage(1);
                  setStatus(e.target.value);
                }}
              >
                <option value="All">All Statuses</option>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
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
                aria-label="Sort projects"
              >
                <option value="newest">Newest</option>
                <option value="budget_high">Highest Budget</option>
                <option value="budget_low">Lowest Budget</option>
                <option value="deadline">Earliest Deadline</option>
              </select>
              <button type="submit" className="btn btn-primary" title="Apply">
                <Filter size={15} />
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleReset} title="Reset">
                <RotateCcw size={15} />
              </button>
            </div>
          </div>
        </form>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <LoadingSpinner label="Searching projects..." />
        ) : projects.length === 0 ? (
          <EmptyState
            icon={FolderSearch}
            title="No matching projects found"
            description="Try clearing a filter, broadening your budget range, or searching for another skill."
            action={
              <button type="button" className="btn btn-primary" onClick={handleReset}>
                <Search size={15} /> Show All Projects
              </button>
            }
          />
        ) : (
          <>
            <div className="grid-3">
              {projects.map((project) => (
                <ProjectCard
                  key={project._id}
                  project={project}
                  isSaved={savedIds.has(project._id)}
                  onToggleSave={user?.role === 'freelancer' ? handleToggleSave : null}
                />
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
