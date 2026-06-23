import { useState, useEffect } from 'react';
import api from '../../utils/api';

export default function ListingFilters({ filters, onChange }) {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data)).catch(() => {});
  }, []);

  const handleChange = (key, value) => {
    onChange({ ...filters, [key]: value, page: 1 });
  };

  return (
    <div style={{
      background: 'white', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
      padding: '1.25rem', marginBottom: '1.5rem'
    }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <div>
          <label className="form-label">Поиск</label>
          <input
            className="form-input"
            placeholder="Трактор, мотоблок..."
            value={filters.search || ''}
            onChange={e => handleChange('search', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Категория</label>
          <select className="form-select" value={filters.category || ''} onChange={e => handleChange('category', e.target.value)}>
            <option value="">Все категории</option>
            {categories.map(c => (
              <option key={c.slug} value={c.slug}>{c.name} ({c.listings_count})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label">Цена от (₽)</label>
          <input
            type="number" className="form-input" placeholder="0"
            value={filters.minPrice || ''}
            onChange={e => handleChange('minPrice', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Цена до (₽)</label>
          <input
            type="number" className="form-input" placeholder="∞"
            value={filters.maxPrice || ''}
            onChange={e => handleChange('maxPrice', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Бренд</label>
          <input
            className="form-input" placeholder="Kubota, Нева..."
            value={filters.brand || ''}
            onChange={e => handleChange('brand', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Регион</label>
          <input
            className="form-input" placeholder="Москва, Краснодар..."
            value={filters.region || ''}
            onChange={e => handleChange('region', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Сортировка</label>
          <select className="form-select" value={filters.sort || 'newest'} onChange={e => handleChange('sort', e.target.value)}>
            <option value="newest">Сначала новые</option>
            <option value="oldest">Сначала старые</option>
            <option value="price_asc">Цена ↑</option>
            <option value="price_desc">Цена ↓</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => onChange({ sort: 'newest', page: 1 })}>
            Сбросить
          </button>
        </div>
      </div>
    </div>
  );
}
