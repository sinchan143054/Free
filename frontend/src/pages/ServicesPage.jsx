import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter, Layers, RotateCcw, Search } from 'lucide-react';
import { serviceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PROJECT_CATEGORIES } from '../utils/constants';
import ServiceCard from '../components/ServiceCard';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';

export default function ServicesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [skill, setSkill] = useState(searchParams.get('skill') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [maxDelivery, setMaxDelivery] = useState(searchParams.get('maxDelivery') || '');
  const [packageTier, setPackageTier] = useState(searchParams.get('packageTier') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadServices = useCallback(
    async (targetPage = page, overrides = null) => {
      setLoading(true);
      setError('');
      try {
        const params = overrides || {
          q: q.trim(),
          category,
          skill: skill.trim(),
          minPrice,
          maxPrice,
          maxDelivery,
          packageTier,
          sort,
          page: targetPage,
          limit: 9,
        };
        const { data } = await serviceAPI.list(params);
        setServices(data.services || []);
        setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
      } catch {
        setError('Failed to load services. Please check your connection and try again.');
      } finally {
        setLoading(false);
      }
    },
    [q, category, skill, minPrice, maxPrice, maxDelivery, packageTier, sort, page]
  );

  useEffect(() => {
    loadServices(page);
  }, [category, packageTier, sort, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleApply = (e) => {
    e.preventDefault();
    setPage(1);
    const params = {};
    if (q.trim()) params.q = q.trim();
    if (category !== 'All') params.category = category;
    if (skill.trim()) params.skill = skill.trim();
    if (packageTier) params.packageTier = packageTier;
    setSearchParams(params);
    loadServices(1);
  };

  const handleReset = () => {
    setQ('');
    setCategory('All');
    setSkill('');
    setMinPrice('');
    setMaxPrice('');
    setMaxDelivery('');
    setPackageTier('');
    setSort('newest');
    setPage(1);
    setSearchParams({});
    loadServices(1, {
      q: '',
      category: 'All',
      skill: '',
      minPrice: '',
      maxPrice: '',
      maxDelivery: '',
      packageTier: '',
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
            <span className="eyebrow">Predefined Packages</span>
            <h1 className="page-title">Service Marketplace</h1>
            <p className="page-subtitle">
              Compare Basic, Standard, and Premium deliverables with clear turnaround times and transparent pricing.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="badge badge-accent">{pagination.total} services</span>
            {user?.role === 'freelancer' && (
              <Link to="/settings?tab=services" className="btn btn-primary btn-sm">
                Manage My Services
              </Link>
            )}
          </div>
        </div>

        <form className="card" style={{ marginBottom: 24 }} onSubmit={handleApply}>
          <div className="grid-4" style={{ gap: 14, marginBottom: 14 }}>
            <div>
              <label className="form-label" htmlFor="svc-q">Search Services</label>
              <input
                id="svc-q"
                type="text"
                className="form-control"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. Power BI, Logo, React..."
              />
            </div>
            <div>
              <label className="form-label" htmlFor="svc-cat">Category</label>
              <select
                id="svc-cat"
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
              <label className="form-label" htmlFor="svc-skill">Skill / Tool</label>
              <input
                id="svc-skill"
                type="text"
                className="form-control"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                placeholder="Figma, SQL, Premiere Pro"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="svc-tier">Package Tier</label>
              <select
                id="svc-tier"
                className="form-control"
                value={packageTier}
                onChange={(e) => {
                  setPage(1);
                  setPackageTier(e.target.value);
                }}
              >
                <option value="">All Tiers</option>
                <option value="standard">Includes Standard Tier</option>
                <option value="premium">Includes Premium Tier</option>
              </select>
            </div>
          </div>

          <div className="grid-4" style={{ gap: 14, alignItems: 'end' }}>
            <div>
              <label className="form-label" htmlFor="svc-min">Min Starting Price ($)</label>
              <input
                id="svc-min"
                type="number"
                min="0"
                className="form-control"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="e.g. 50"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="svc-max">Max Starting Price ($)</label>
              <input
                id="svc-max"
                type="number"
                min="0"
                className="form-control"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="e.g. 1500"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="svc-del">Max Delivery (Days)</label>
              <input
                id="svc-del"
                type="number"
                min="1"
                className="form-control"
                value={maxDelivery}
                onChange={(e) => setMaxDelivery(e.target.value)}
                placeholder="e.g. 7"
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <select
                className="form-control"
                value={sort}
                onChange={(e) => {
                  setPage(1);
                  setSort(e.target.value);
                }}
                aria-label="Sort services"
              >
                <option value="newest">Newest</option>
                <option value="popular">Most Ordered</option>
                <option value="price_low">Price: Low to High</option>
                <option value="price_high">Price: High to Low</option>
                <option value="fast_delivery">Fastest Delivery</option>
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
          <LoadingSpinner label="Loading services..." />
        ) : error ? (
          <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span>{error}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadServices(page)}>
              Retry
            </button>
          </div>
        ) : services.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No services matched your filters"
            description="Try clearing a filter or searching across all categories."
            action={
              <button type="button" className="btn btn-primary" onClick={handleReset}>
                <Search size={15} /> Show All Services
              </button>
            }
          />
        ) : (
          <>
            <div className="grid-3">
              {services.map((svc) => (
                <ServiceCard key={svc._id} service={svc} />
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
