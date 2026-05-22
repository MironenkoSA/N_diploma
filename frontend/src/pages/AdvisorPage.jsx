import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import ListingCard from '../components/listings/ListingCard';
import toast from 'react-hot-toast';

const TASKS = [
  { value: 'garden', label: '🌱 Сад / огород', desc: 'Вспашка, культивация, полив' },
  { value: 'farming', label: '🌾 Полевые работы', desc: 'Вспашка полей, посев' },
  { value: 'excavation', label: '⛏️ Земляные работы', desc: 'Копка, планировка участка' },
  { value: 'transport', label: '🚛 Перевозка', desc: 'Грузы по участку и ферме' },
];

export default function AdvisorPage() {
  const [form, setForm] = useState({ tasks: [], budget: '', areaHa: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const toggleTask = (val) => {
    setForm(prev => ({
      ...prev,
      tasks: prev.tasks.includes(val) ? prev.tasks.filter(t => t !== val) : [...prev.tasks, val]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.tasks.length === 0) { toast.error('Выберите хотя бы одну задачу'); return; }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      form.tasks.forEach(t => params.append('tasks', t));
      if (form.budget) params.set('budget', form.budget);
      if (form.areaHa) params.set('areaHa', form.areaHa);
      const { data } = await api.get(`/advisor/recommend?${params}`);
      setResult(data);
    } catch { toast.error('Ошибка получения рекомендаций'); }
    finally { setLoading(false); }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: '960px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', marginBottom: '0.5rem' }}>
            🔍 Подбор техники
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.05rem' }}>
            Ответьте на несколько вопросов — мы найдём подходящую технику
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div className="card-body">
              <h3 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--text-secondary)' }}>
                1. Какие задачи нужно решить? *
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                {TASKS.map(t => (
                  <label key={t.value} style={{
                    display: 'flex', gap: '0.75rem', padding: '0.875rem', borderRadius: 'var(--radius)',
                    border: `2px solid ${form.tasks.includes(t.value) ? 'var(--green-400)' : 'var(--border)'}`,
                    background: form.tasks.includes(t.value) ? 'var(--green-100)' : 'white',
                    cursor: 'pointer', transition: 'all 0.15s'
                  }}>
                    <input type="checkbox" checked={form.tasks.includes(t.value)}
                      onChange={() => toggleTask(t.value)} style={{ display: 'none' }} />
                    <div>
                      <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{t.label}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="card">
              <div className="card-body">
                <h3 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--text-secondary)' }}>
                  2. Максимальный бюджет
                </h3>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="form-input"
                    placeholder="Например: 500000"
                    value={form.budget}
                    onChange={e => setForm(f => ({ ...f, budget: e.target.value }))}
                  />
                  <span style={{
                    position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                    color: 'var(--text-muted)', fontSize: '0.875rem', pointerEvents: 'none'
                  }}>₽</span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  Оставьте пустым — без ограничений
                </p>
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <h3 style={{ marginBottom: '1rem', fontSize: '1rem', color: 'var(--text-secondary)' }}>
                  3. Площадь участка
                </h3>
                <div style={{ position: 'relative' }}>
                  <input type="number" step="0.1" className="form-input"
                    placeholder="Например: 2"
                    value={form.areaHa}
                    onChange={e => setForm(f => ({ ...f, areaHa: e.target.value }))}
                  />
                  <span style={{
                    position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                    color: 'var(--text-muted)', fontSize: '0.875rem', pointerEvents: 'none'
                  }}>га</span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  Оставьте пустым — без ограничений
                </p>
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <button type="submit" disabled={loading} className="btn btn-primary btn-lg">
              {loading ? '⏳ Подбираем...' : '🔍 Подобрать технику'}
            </button>
          </div>
        </form>

        {result && (
          <div style={{ marginTop: '3rem' }}>
            {/* Recommendations */}
            {result.rules.length > 0 && (
              <div style={{ marginBottom: '2rem' }}>
                <h2 style={{ marginBottom: '1rem' }}>💡 Что рекомендуем</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {result.rules.map((r, i) => (
                    <div key={i} style={{
                      background: 'var(--green-100)', border: '1px solid var(--green-200)',
                      padding: '1rem', borderRadius: 'var(--radius-lg)'
                    }}>
                      <p style={{ fontWeight: 600, color: 'var(--green-700)', marginBottom: '0.25rem' }}>
                        {r.description}
                      </p>
                      <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                        Бренды: {r.recommendedBrands.join(', ')}
                        {r.powerRange && ` · Мощность: ${r.powerRange}`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Listings */}
            <h2 style={{ marginBottom: '1rem' }}>
              📋 Подходящие объявления ({result.listings.length})
            </h2>
            {result.listings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                <p>По вашим параметрам нет активных объявлений.</p>
                <p style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
                  Попробуйте изменить параметры или <Link to="/">посмотреть все объявления</Link>
                </p>
              </div>
            ) : (
              <div className="grid-cards">
                {result.listings.map(l => <ListingCard key={l.id} listing={l} />)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
