import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const statusLabels = {
  active: '✅ Активно', sold: '✔ Продано',
  archived: '📦 Архив', moderation: '⏳ Модерация'
};
const statusColors = {
  active: 'var(--green-500)', sold: 'var(--text-muted)',
  archived: 'var(--earth-400)', moderation: 'var(--gold)'
};

const PAGE_SIZE = 10;

// Toast-based confirm
const confirmToast = (message) =>
  new Promise((resolve) => {
    toast(
      (t) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <span style={{ fontWeight: 500 }}>{message}</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-danger btn-sm"
              onClick={() => { toast.dismiss(t.id); resolve(true); }}>Удалить</button>
            <button className="btn btn-secondary btn-sm"
              onClick={() => { toast.dismiss(t.id); resolve(false); }}>Отмена</button>
          </div>
        </div>
      ),
      { duration: 10000 }
    );
  });

export default function ProfilePage() {
  const { user } = useAuthStore();
  const [listings, setListings] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(1);
  const [total, setTotal]       = useState(0);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const fetchListings = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/listings/my?page=${p}&limit=${PAGE_SIZE}`);
      // Backend returns array; wrap with pagination info if not already wrapped
      if (Array.isArray(data)) {
        setListings(data);
        // If fewer than PAGE_SIZE returned and page=1, that's the total
        setTotal(p === 1 && data.length < PAGE_SIZE ? data.length : total || data.length + (p - 1) * PAGE_SIZE);
      } else {
        setListings(data.listings || data);
        setTotal(data.total || 0);
      }
    } catch {
      toast.error('Ошибка загрузки объявлений');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchListings(page); }, [page]);

  const changeStatus = async (id, status) => {
    try {
      await api.put(`/listings/${id}`, { status });
      setListings(prev => prev.map(l => l.id === id ? { ...l, status } : l));
      toast.success('Статус обновлён');
    } catch { toast.error('Ошибка обновления статуса'); }
  };

  const deleteListing = async (id) => {
    const confirmed = await confirmToast('Удалить объявление? Это действие необратимо.');
    if (!confirmed) return;
    try {
      await api.delete(`/listings/${id}`);
      const newListings = listings.filter(l => l.id !== id);
      const newTotal    = total - 1;
      setTotal(newTotal);
      // If page is now empty and not first page, go back
      if (newListings.length === 0 && page > 1) {
        setPage(p => p - 1);
      } else {
        setListings(newListings);
      }
      toast.success('Удалено');
    } catch { toast.error('Ошибка удаления'); }
  };

  return (
    <div className="page">
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <h1>Мои объявления</h1>
            <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>{user?.email}</p>
          </div>
          <Link to="/listings/new" className="btn btn-primary">+ Новое объявление</Link>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner"/></div>
        ) : listings.length === 0 && page === 1 ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '3rem' }}>📋</p>
            <p>У вас пока нет объявлений</p>
            <Link to="/listings/new" className="btn btn-primary" style={{ marginTop: '1rem', display: 'inline-flex' }}>
              Разместить первое
            </Link>
          </div>
        ) : (
          <>
            {/* Counter */}
            {total > 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                Всего {total} объявлений
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {listings.map(l => (
                <div key={l.id} className="card">
                  <div style={{ display: 'flex', gap: '1rem', padding: '1rem', alignItems: 'center' }}>
                    {/* Thumbnail */}
                    <div style={{
                      width: '100px', height: '72px', background: 'var(--earth-100)', borderRadius: '6px',
                      overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      {l.main_image
                        ? <img src={l.main_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <span style={{ fontSize: '2rem', opacity: 0.4 }}>🚜</span>
                      }
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <Link to={`/listings/${l.id}`} style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {l.title}
                        </Link>
                        <span style={{ color: statusColors[l.status], fontSize: '0.8rem', fontWeight: 600, flexShrink: 0 }}>
                          {statusLabels[l.status]}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {new Intl.NumberFormat('ru-RU').format(l.price)} ₽ · {l.category_name} · 👁 {l.views_count}
                      </p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {new Date(l.created_at).toLocaleDateString('ru-RU')}
                      </p>
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {l.status === 'active' && (
                        <button className="btn btn-secondary btn-sm" onClick={() => changeStatus(l.id, 'sold')}>
                          Продано
                        </button>
                      )}
                      {l.status === 'sold' && (
                        <button className="btn btn-secondary btn-sm" onClick={() => changeStatus(l.id, 'active')}>
                          Снова активно
                        </button>
                      )}
                      <Link to={`/listings/${l.id}/edit`} className="btn btn-secondary btn-sm">✏️</Link>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteListing(l.id)}>🗑</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '2rem', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}
                >
                  ← Назад
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button key={p}
                    className={`btn btn-sm ${p === page ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                ))}

                <button
                  className="btn btn-secondary btn-sm"
                  disabled={page === totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  Вперёд →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
