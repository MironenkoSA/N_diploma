import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import ListingCard from '../components/listings/ListingCard';
import ListingFilters from '../components/listings/ListingFilters';
import { useDebounce } from '../utils/useDebounce';

export default function HomePage() {
  const [data, setData]       = useState({ listings: [], total: 0, pages: 1 });
  const [filters, setFilters] = useState({ page: 1, sort: 'newest' });
  const [loading, setLoading] = useState(true);

  // Fix #13: debounce text search fields so we don't fire on every keystroke
  const debouncedSearch = useDebounce(filters.search, 400);
  const debouncedBrand  = useDebounce(filters.brand,  400);
  const debouncedRegion = useDebounce(filters.region, 400);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      // Use debounced values for text fields, direct values for others
      const effectiveFilters = {
        ...filters,
        search: debouncedSearch,
        brand:  debouncedBrand,
        region: debouncedRegion,
      };
      Object.entries(effectiveFilters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const { data: result } = await api.get(`/listings?${params}`);
      setData(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters.page, filters.sort, filters.category, filters.minPrice, filters.maxPrice,
      debouncedSearch, debouncedBrand, debouncedRegion]);

  useEffect(() => { fetchListings(); }, [fetchListings]);

  return (
    <div className="page">
      <div className="container">
        {/* Hero */}
        <div style={{
          background: 'linear-gradient(135deg, var(--earth-800) 0%, var(--green-900) 100%)',
          borderRadius: 'var(--radius-lg)', padding: '3rem 2rem', marginBottom: '2rem',
          color: 'white', textAlign: 'center', position: 'relative', overflow: 'hidden'
        }}>
          <div style={{ position: 'absolute', inset: 0, opacity: 0.05,
            backgroundImage: 'repeating-linear-gradient(45deg, currentColor 0, currentColor 1px, transparent 0, transparent 50%)',
            backgroundSize: '20px 20px' }} />
          <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.75rem)', marginBottom: '0.75rem', position: 'relative' }}>
            🌾 Техника для фермеров
          </h1>
          <p style={{ opacity: 0.85, fontSize: '1.05rem', marginBottom: '1.5rem', position: 'relative' }}>
            Поддержанные мотоблоки, мини-тракторы, экскаваторы и навесное оборудование
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap', position: 'relative' }}>
            <Link to="/advisor" className="btn btn-primary btn-lg">
              🔍 Подобрать технику
            </Link>
            <Link to="/listings/new" className="btn btn-secondary btn-lg">
              + Разместить объявление
            </Link>
          </div>
        </div>

        {/* Filters */}
        <ListingFilters filters={filters} onChange={setFilters} />

        {/* Results header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', color: 'var(--text-secondary)' }}>
            {loading ? 'Загрузка...' : `${data.total} объявлений`}
          </h2>
        </div>

        {/* Listings grid */}
        {loading ? (
          <div className="loading-center"><div className="spinner"/></div>
        ) : data.listings.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</p>
            <p>По вашему запросу ничего не найдено</p>
            <button className="btn btn-secondary" style={{ marginTop: '1rem' }}
              onClick={() => setFilters({ page: 1, sort: 'newest' })}>
              Сбросить фильтры
            </button>
          </div>
        ) : (
          <>
            <div className="grid-cards">
              {data.listings.map(l => <ListingCard key={l.id} listing={l} />)}
            </div>

            {/* Pagination */}
            {data.pages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem', flexWrap: 'wrap' }}>
                {Array.from({ length: data.pages }, (_, i) => i + 1).map(p => (
                  <button key={p}
                    className={`btn ${p === filters.page ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                    onClick={() => setFilters(f => ({ ...f, page: p }))}>
                    {p}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
