import { useState, useEffect } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';

const tabs = [
  { id: 'stats', label: '📊 Статистика' },
  { id: 'listings', label: '📋 Объявления' },
  { id: 'users', label: '👥 Пользователи' },
];

function StatCard({ label, value, color = 'var(--green-500)' }) {
  return (
    <div style={{
      background: 'white', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)',
      padding: '1.5rem', textAlign: 'center'
    }}>
      <div style={{ fontSize: '2.5rem', fontFamily: "'Playfair Display', serif", fontWeight: 700, color }}>{value}</div>
      <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>{label}</div>
    </div>
  );
}

export default function AdminPage() {
  const [tab, setTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [listingStatus, setListingStatus] = useState('');

  useEffect(() => {
    if (tab === 'stats' && !stats) {
      setLoading(true);
      api.get('/admin/stats').then(r => setStats(r.data)).finally(() => setLoading(false));
    }
    if (tab === 'users' && users.length === 0) {
      setLoading(true);
      api.get('/admin/users').then(r => setUsers(r.data)).finally(() => setLoading(false));
    }
  }, [tab]);

  useEffect(() => {
    if (tab === 'listings') {
      setLoading(true);
      const params = listingStatus ? `?status=${listingStatus}` : '';
      api.get(`/admin/listings${params}`).then(r => setListings(r.data)).finally(() => setLoading(false));
    }
  }, [tab, listingStatus]);

  const toggleUser = async (id) => {
    const { data } = await api.patch(`/admin/users/${id}/toggle`);
    setUsers(prev => prev.map(u => u.id === id ? { ...u, is_active: data.isActive } : u));
    toast.success(data.isActive ? 'Пользователь активирован' : 'Пользователь заблокирован');
  };

  const moderateListing = async (id, status) => {
    await api.patch(`/admin/listings/${id}/status`, { status });
    setListings(prev => prev.map(l => l.id === id ? { ...l, status } : l));
    toast.success('Статус обновлён');
  };

  const toggleFeatured = async (id) => {
    const { data } = await api.patch(`/admin/listings/${id}/featured`);
    setListings(prev => prev.map(l => l.id === id ? { ...l, is_featured: data.isFeatured } : l));
    toast.success(data.isFeatured ? 'Добавлено в топ' : 'Убрано из топа');
  };

  return (
    <div className="page">
      <div className="container">
        <h1 style={{ marginBottom: '1.5rem' }}>⚙️ Панель администратора</h1>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border)', paddingBottom: '0' }}>
          {tabs.map(t => (
            <button key={t.id}
              className={`btn btn-ghost`}
              style={{
                borderRadius: '6px 6px 0 0', paddingBottom: '0.75rem',
                borderBottom: tab === t.id ? '2px solid var(--green-500)' : '2px solid transparent',
                marginBottom: '-2px', color: tab === t.id ? 'var(--green-500)' : 'var(--text-muted)'
              }}
              onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {loading && <div className="loading-center"><div className="spinner"/></div>}

        {/* Stats */}
        {tab === 'stats' && stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <StatCard label="Всего пользователей" value={stats.totalUsers} />
            <StatCard label="Всего объявлений" value={stats.totalListings} />
            <StatCard label="Активных объявлений" value={stats.activeListings} color="var(--green-500)" />
            <StatCard label="Продано" value={stats.soldListings} color="var(--earth-500)" />
          </div>
        )}

        {/* Listings */}
        {tab === 'listings' && !loading && (
          <div>
            <div style={{ marginBottom: '1rem' }}>
              <select className="form-select" style={{ width: 'auto' }}
                value={listingStatus} onChange={e => setListingStatus(e.target.value)}>
                <option value="">Все статусы</option>
                <option value="active">Активные</option>
                <option value="moderation">На модерации</option>
                <option value="sold">Проданные</option>
                <option value="archived">Архив</option>
              </select>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ background: 'var(--earth-50)', borderBottom: '2px solid var(--border)' }}>
                    {['Название', 'Продавец', 'Цена', 'Категория', 'Статус', 'Просмотры', 'Действия'].map(h => (
                      <th key={h} style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {listings.map(l => (
                    <tr key={l.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '0.75rem', maxWidth: '200px' }}>
                        <a href={`/listings/${l.id}`} target="_blank" rel="noopener" style={{ fontSize: '0.85rem' }}>
                          {l.title.slice(0, 50)}{l.title.length > 50 ? '...' : ''}
                        </a>
                        {l.is_featured && <span style={{ marginLeft: '0.5rem', color: 'var(--gold)', fontSize: '0.75rem' }}>★TOP</span>}
                      </td>
                      <td style={{ padding: '0.75rem' }}>{l.seller_name}</td>
                      <td style={{ padding: '0.75rem' }}>{new Intl.NumberFormat('ru-RU').format(l.price)} ₽</td>
                      <td style={{ padding: '0.75rem' }}>{l.category_name}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <select
                          value={l.status}
                          onChange={e => moderateListing(l.id, e.target.value)}
                          style={{ fontSize: '0.8rem', padding: '0.25rem', border: '1px solid var(--border)', borderRadius: '4px' }}>
                          <option value="active">Активно</option>
                          <option value="moderation">Модерация</option>
                          <option value="sold">Продано</option>
                          <option value="archived">Архив</option>
                        </select>
                      </td>
                      <td style={{ padding: '0.75rem' }}>{l.views_count}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <button
                          className={`btn btn-sm ${l.is_featured ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => toggleFeatured(l.id)}
                          title={l.is_featured ? 'Убрать из топа' : 'В топ'}>
                          ★
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Users */}
        {tab === 'users' && !loading && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ background: 'var(--earth-50)', borderBottom: '2px solid var(--border)' }}>
                  {['Имя', 'Email', 'Роль', 'Объявлений', 'Дата', 'Статус', ''].map(h => (
                    <th key={h} style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--border)', opacity: u.is_active ? 1 : 0.5 }}>
                    <td style={{ padding: '0.75rem', fontWeight: 500 }}>{u.name}</td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <span className={`badge ${u.role_name === 'admin' ? 'badge-good' : 'badge-unknown'}`}>
                        {u.role_name}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem', textAlign: 'center' }}>{u.listings_count}</td>
                    <td style={{ padding: '0.75rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      {new Date(u.created_at).toLocaleDateString('ru-RU')}
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      <span className={`badge ${u.is_active ? 'badge-good' : 'badge-bad'}`}>
                        {u.is_active ? 'Активен' : 'Заблокирован'}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      {u.role_name !== 'admin' && (
                        <button
                          className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-secondary'}`}
                          onClick={() => toggleUser(u.id)}>
                          {u.is_active ? 'Блок.' : 'Разблок.'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
