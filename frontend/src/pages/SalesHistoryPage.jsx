import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';

const statusLabel = { completed: { text: 'Продано', color: 'var(--green-600)', bg: 'var(--green-100)' }, pending: { text: 'Ожидает', color: '#92400e', bg: '#fef3c7' }, cancelled: { text: 'Отменено', color: 'var(--rust)', bg: '#fee2e2' } };

export default function SalesHistoryPage() {
  const [data, setData]         = useState({ transactions: [], total: 0, pages: 1 });
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(true);
  const [totalRevenue, setTotalRevenue] = useState(0);

  useEffect(() => {
    setLoading(true);
    api.get(`/transactions/my-sales?page=${page}&limit=20`)
      .then(r => {
        setData(r.data);
        if (page === 1) {
          const rev = r.data.transactions.filter(t => t.status === 'completed').reduce((sum, t) => sum + parseFloat(t.amount), 0);
          setTotalRevenue(rev);
        }
      })
      .catch(() => toast.error('Ошибка загрузки истории'))
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: '900px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <h1>💰 История продаж</h1>
          {data.total > 0 && (
            <div style={{ background: 'var(--green-100)', border: '1px solid var(--green-300)', padding: '0.5rem 1rem', borderRadius: 'var(--radius)', fontSize: '0.9rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>Всего сделок: </span>
              <strong>{data.total}</strong>
              {totalRevenue > 0 && <span style={{ marginLeft: '1rem', color: 'var(--text-muted)' }}>Выручка: <strong style={{ color: 'var(--green-700)' }}>{new Intl.NumberFormat('ru-RU').format(Math.round(totalRevenue))} ₽</strong></span>}
            </div>
          )}
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner"/></div>
        ) : data.transactions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '3rem' }}>📋</p>
            <p style={{ marginBottom: '1rem' }}>История продаж пуста</p>
            <p style={{ fontSize: '0.875rem' }}>Когда вы отметите объявление как «Продано», оно появится здесь</p>
            <Link to="/profile" className="btn btn-secondary" style={{ marginTop: '1rem', display: 'inline-flex' }}>Мои объявления</Link>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {data.transactions.map(tx => {
                const sl = statusLabel[tx.status] || statusLabel.completed;
                return (
                  <div key={tx.id} className="card">
                    <div style={{ display: 'flex', gap: '1rem', padding: '1rem', alignItems: 'center' }}>
                      {/* Thumbnail */}
                      <div style={{ width: '80px', height: '60px', background: 'var(--earth-100)', borderRadius: '6px', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {tx.listing_image
                          ? <img src={tx.listing_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <span style={{ fontSize: '1.5rem', opacity: 0.4 }}>🚜</span>
                        }
                      </div>
                      {/* Info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 600, marginBottom: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {tx.listing_title || 'Объявление удалено'}
                        </p>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {tx.category_name} · {new Date(tx.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                        {tx.note && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '0.2rem' }}>📝 {tx.note}</p>}
                      </div>
                      {/* Amount + status */}
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <p style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--green-700)' }}>
                          +{new Intl.NumberFormat('ru-RU').format(parseFloat(tx.amount))} ₽
                        </p>
                        <span style={{ display: 'inline-block', marginTop: '0.25rem', fontSize: '0.75rem', fontWeight: 600, padding: '2px 8px', borderRadius: '4px', color: sl.color, background: sl.bg }}>
                          {sl.text}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {data.pages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Назад</button>
                {Array.from({ length: data.pages }, (_, i) => i + 1).map(p => (
                  <button key={p} className={`btn btn-sm ${p === page ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setPage(p)}>{p}</button>
                ))}
                <button className="btn btn-secondary btn-sm" disabled={page === data.pages} onClick={() => setPage(p => p + 1)}>Вперёд →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
