import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import ListingCard from '../components/listings/ListingCard';
import toast from 'react-hot-toast';

export function FavoritesPage() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    api.get('/listings/favorites').then(r => setFavorites(r.data)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <div className="container">
        <h1 style={{ marginBottom: '1.5rem' }}>❤️ Избранное</h1>
        {loading ? (
          <div className="loading-center"><div className="spinner"/></div>
        ) : favorites.length === 0 ? (
          // Fix #18: helpful empty state with CTA
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '3rem' }}>❤️</p>
            <p style={{ marginBottom: '1rem' }}>В избранном пусто</p>
            <Link to="/" className="btn btn-primary">Найти технику</Link>
          </div>
        ) : (
          <div className="grid-cards">
            {favorites.map(l => <ListingCard key={l.id} listing={l} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export function SubscriptionsPage() {
  const [subs, setSubs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ email: '', categoryId: '', maxPrice: '', region: '' });

  useEffect(() => {
    Promise.all([
      api.get('/subscriptions/my').then(r => setSubs(r.data)),
      api.get('/categories').then(r => setCategories(r.data))
    ]).finally(() => setLoading(false));
  }, []);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/subscriptions', {
        ...form,
        categoryId: form.categoryId ? parseInt(form.categoryId) : undefined,
        maxPrice:   form.maxPrice   ? parseFloat(form.maxPrice)   : undefined
      });
      setSubs(prev => [data, ...prev]);
      setShowForm(false);
      setForm({ email: '', categoryId: '', maxPrice: '', region: '' });
      // Fix #21: toast instead of alert
      toast.success('Подписка создана');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка создания подписки');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/subscriptions/${id}`);
      setSubs(prev => prev.filter(s => s.id !== id));
      // Fix #21: toast instead of alert
      toast.success('Подписка удалена');
    } catch {
      toast.error('Ошибка удаления подписки');
    }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: '760px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1>🔔 Подписки на поиск</h1>
          <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Отмена' : '+ Новая подписка'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubscribe} style={{
            background: 'white', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
            padding: '1.5rem', marginBottom: '1.5rem'
          }}>
            <h3 style={{ marginBottom: '1rem' }}>Настройка подписки</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Вы получите email, когда появятся новые объявления по вашим критериям.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Email для уведомлений *</label>
                <input type="email" className="form-input" required value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Категория</label>
                <select className="form-select" value={form.categoryId}
                  onChange={e => setForm(f => ({ ...f, categoryId: e.target.value }))}>
                  <option value="">Все категории</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Максимальная цена (₽)</label>
                <input type="number" className="form-input" placeholder="Без ограничения"
                  value={form.maxPrice} onChange={e => setForm(f => ({ ...f, maxPrice: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Регион</label>
                <input className="form-input" placeholder="Краснодар..."
                  value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} />
              </div>
            </div>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? '⏳ Создание...' : 'Подписаться'}
            </button>
          </form>
        )}

        {loading ? (
          <div className="loading-center"><div className="spinner"/></div>
        ) : subs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '2rem' }}>🔔</p>
            <p>У вас нет активных подписок</p>
            <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
              Создайте подписку, чтобы получать уведомления о новых объявлениях
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {subs.map(s => (
              <div key={s.id} style={{
                background: 'white', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <div>
                  <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{s.email}</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {s.category_name || 'Все категории'}
                    {s.max_price && ` · до ${new Intl.NumberFormat('ru-RU').format(s.max_price)} ₽`}
                    {s.region && ` · ${s.region}`}
                  </p>
                </div>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s.id)}>Удалить</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default FavoritesPage;
