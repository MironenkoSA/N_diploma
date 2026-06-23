import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';

const statusLabels = { active:'✅ Активно', sold:'✔ Продано', archived:'📦 Архив', moderation:'⏳ Модерация' };
const statusColors = { active:'var(--green-500)', sold:'var(--text-muted)', archived:'var(--earth-400)', moderation:'#f59e0b' };

// ── Toast-based confirm ───────────────────────────────
const confirmToast = (msg) => new Promise(resolve => {
  toast(t => (
    <div style={{ display:'flex', flexDirection:'column', gap:'0.5rem' }}>
      <span style={{ fontWeight:500 }}>{msg}</span>
      <div style={{ display:'flex', gap:'0.5rem' }}>
        <button className="btn btn-danger btn-sm"
          onClick={() => { toast.dismiss(t.id); resolve(true); }}>Удалить</button>
        <button className="btn btn-secondary btn-sm"
          onClick={() => { toast.dismiss(t.id); resolve(false); }}>Отмена</button>
      </div>
    </div>
  ), { duration: 10000 });
});

// ── Contact settings ──────────────────────────────────
function ContactSettings() {
  const { user } = useAuthStore();
  const [showPhone, setShowPhone] = useState(user?.showPhone ?? true);
  const [showEmail, setShowEmail] = useState(user?.showEmail ?? false);
  const [saving, setSaving] = useState(false);

  const save = async (phone, email) => {
    setSaving(true);
    try {
      await api.put('/profile/contact-settings', { showPhone: phone, showEmail: email });
      toast.success('Настройки сохранены');
    } catch { toast.error('Ошибка сохранения'); }
    finally { setSaving(false); }
  };

  const toggle = (field, value) => {
    // Require at least one contact option
    if (!value) {
      if (field === 'phone' && !showEmail) {
        toast.error('Должен быть выбран хотя бы один способ связи');
        return;
      }
      if (field === 'email' && !showPhone) {
        toast.error('Должен быть выбран хотя бы один способ связи');
        return;
      }
    }
    if (field === 'phone') { setShowPhone(value); save(value, showEmail); }
    else                   { setShowEmail(value); save(showPhone, value); }
  };

  return (
    <div className="card" style={{ marginBottom:'1.5rem' }}>
      <div className="card-body">
        <h3 style={{ fontSize:'1rem', marginBottom:'0.75rem', color:'var(--earth-700)' }}>
          📬 Контакты в объявлениях
        </h3>
        <p style={{ fontSize:'0.85rem', color:'var(--text-muted)', marginBottom:'1rem' }}>
          Выберите, что видят покупатели на странице вашего объявления
        </p>
        <div style={{ display:'flex', gap:'1.5rem', flexWrap:'wrap' }}>
          <label style={{ display:'flex', alignItems:'center', gap:'0.5rem', cursor:'pointer' }}>
            <input type="checkbox" checked={showPhone}
              onChange={e => toggle('phone', e.target.checked)} disabled={saving} />
            <span style={{ fontSize:'0.9rem' }}>
              📞 Показывать телефон {user?.phone ? `(${user.phone})` : '(не указан)'}
            </span>
          </label>
          <label style={{ display:'flex', alignItems:'center', gap:'0.5rem', cursor:'pointer' }}>
            <input type="checkbox" checked={showEmail}
              onChange={e => toggle('email', e.target.checked)} disabled={saving} />
            <span style={{ fontSize:'0.9rem' }}>
              ✉️ Показывать email {user?.email ? `(${user.email})` : ''}
            </span>
          </label>
        </div>
        {!user?.phone && showPhone && (
          <p style={{ marginTop:'0.5rem', fontSize:'0.8rem', color:'var(--earth-500)' }}>
            ⚠️ Телефон не заполнен — покупатели его не увидят
          </p>
        )}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────
const PAGE_SIZE = 10;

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
      // Fix 6: backend returns {listings, total, page, pages} shape
      if (Array.isArray(data)) {
        setListings(data);
        setTotal(data.length);
      } else {
        setListings(data.listings || []);
        setTotal(data.total || 0);
      }
    } catch { toast.error('Ошибка загрузки'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchListings(page); }, [page]);

  // Fix 10: changeStatus to 'sold' also creates a transaction record
  const changeStatus = async (id, status) => {
    try {
      await api.put(`/listings/${id}`, { status });
      if (status === 'sold') {
        // Create transaction record so history works
        await api.post('/transactions/mark-sold', { listingId: id }).catch(() => {});
      }
      setListings(prev => prev.map(l => l.id === id ? { ...l, status } : l));
      toast.success('Статус обновлён');
    } catch { toast.error('Ошибка обновления статуса'); }
  };

  const deleteListing = async (id) => {
    const ok = await confirmToast('Удалить объявление? Это действие необратимо.');
    if (!ok) return;
    try {
      await api.delete(`/listings/${id}`);
      const next = listings.filter(l => l.id !== id);
      setTotal(t => t - 1);
      if (next.length === 0 && page > 1) setPage(p => p - 1);
      else setListings(next);
      toast.success('Удалено');
    } catch { toast.error('Ошибка удаления'); }
  };

  return (
    <div className="page">
      <div className="container">
        {/* Header */}
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
          marginBottom:'1.5rem', flexWrap:'wrap', gap:'1rem' }}>
          <div>
            <h1>Мои объявления</h1>
            <p style={{ color:'var(--text-muted)', marginTop:'0.25rem', fontSize:'0.875rem' }}>{user?.email}</p>
          </div>
          <div style={{ display:'flex', gap:'0.5rem', flexWrap:'wrap' }}>
            <Link to="/sales-history" className="btn btn-secondary">💰 История продаж</Link>
            <Link to="/listings/new"  className="btn btn-primary">+ Новое объявление</Link>
          </div>
        </div>

        <ContactSettings />

        {loading ? (
          <div className="loading-center"><div className="spinner"/></div>
        ) : listings.length === 0 && page === 1 ? (
          <div style={{ textAlign:'center', padding:'4rem', color:'var(--text-muted)' }}>
            <p style={{ fontSize:'3rem' }}>📋</p>
            <p style={{ marginBottom:'1rem' }}>У вас пока нет объявлений</p>
            <Link to="/listings/new" className="btn btn-primary" style={{ display:'inline-flex' }}>
              Разместить первое
            </Link>
          </div>
        ) : (
          <>
            {total > 0 && (
              <p style={{ color:'var(--text-muted)', fontSize:'0.875rem', marginBottom:'1rem' }}>
                Всего {total} объявлений
              </p>
            )}

            <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
              {listings.map(l => (
                <div key={l.id} className="card">
                  <div style={{ display:'flex', gap:'1rem', padding:'1rem', alignItems:'center' }}>
                    <div style={{ width:'100px', height:'72px', background:'var(--earth-100)',
                      borderRadius:'6px', overflow:'hidden', flexShrink:0,
                      display:'flex', alignItems:'center', justifyContent:'center' }}>
                      {l.main_image
                        ? <img src={l.main_image} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                        : <span style={{ fontSize:'2rem', opacity:0.4 }}>🚜</span>
                      }
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:'0.75rem', flexWrap:'wrap' }}>
                        <Link to={`/listings/${l.id}`} style={{ fontWeight:600, color:'var(--text-primary)' }}>
                          {l.title}
                        </Link>
                        <span style={{ color:statusColors[l.status], fontSize:'0.8rem', fontWeight:600 }}>
                          {statusLabels[l.status]}
                        </span>
                      </div>
                      <p style={{ fontSize:'0.875rem', color:'var(--text-muted)', marginTop:'0.25rem' }}>
                        {new Intl.NumberFormat('ru-RU').format(l.price)} ₽ · {l.category_name} · 👁 {l.views_count}
                      </p>
                      <p style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>
                        {new Date(l.created_at).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                    <div style={{ display:'flex', gap:'0.5rem', flexShrink:0, flexWrap:'wrap', justifyContent:'flex-end' }}>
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
              <div style={{ display:'flex', justifyContent:'center', alignItems:'center',
                gap:'0.5rem', marginTop:'2rem', flexWrap:'wrap' }}>
                <button className="btn btn-secondary btn-sm" disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}>← Назад</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button key={p} className={`btn btn-sm ${p === page ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPage(p)}>{p}</button>
                ))}
                <button className="btn btn-secondary btn-sm" disabled={page === totalPages}
                  onClick={() => setPage(p => p + 1)}>Вперёд →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
