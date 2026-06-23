import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

// Stars display component
function Stars({ value, size = '1rem', interactive = false, onChange }) {
  const [hovered, setHovered] = useState(0);
  const display = interactive ? (hovered || value || 0) : (value || 0);
  return (
    <span style={{ display: 'inline-flex', gap: '2px' }}>
      {[1,2,3,4,5].map(n => (
        <span key={n}
          onClick={() => interactive && onChange?.(n)}
          onMouseEnter={() => interactive && setHovered(n)}
          onMouseLeave={() => interactive && setHovered(0)}
          style={{ fontSize: size, cursor: interactive ? 'pointer' : 'default', color: n <= display ? '#f59e0b' : '#d1d5db', transition: 'color 0.1s' }}>
          ★
        </span>
      ))}
    </span>
  );
}

// Rating form — shown when user can leave a review
function RatingForm({ sellerId, listingId, onSubmitted }) {
  const [rating, setRating]   = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!rating) { toast.error('Выберите оценку'); return; }
    setLoading(true);
    try {
      await api.post('/ratings', { sellerId, listingId, rating, comment: comment.trim() || null });
      toast.success('Отзыв оставлен, спасибо!');
      onSubmitted?.();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка отправки отзыва');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 'var(--radius)', padding: '1rem', marginTop: '1rem' }}>
      <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.75rem' }}>✍️ Оставить отзыв о продавце</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
        <Stars value={rating} size="1.5rem" interactive onChange={setRating} />
        {rating > 0 && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{['', 'Плохо', 'Ниже среднего', 'Нормально', 'Хорошо', 'Отлично'][rating]}</span>}
      </div>
      <textarea value={comment} onChange={e => setComment(e.target.value)}
        className="form-textarea" rows={2} placeholder="Комментарий (необязательно)..."
        style={{ marginBottom: '0.5rem' }} />
      <button className="btn btn-primary btn-sm" onClick={submit} disabled={loading || !rating}>
        {loading ? '⏳ Отправка...' : 'Отправить отзыв'}
      </button>
    </div>
  );
}

// Main seller rating widget
export default function SellerRating({ sellerId, listingId, compact = false }) {
  const { user } = useAuthStore();
  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [showAll, setShowAll]     = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const canReview = user && user.id !== sellerId && !submitted;

  const load = () => {
    setLoading(true);
    api.get(`/ratings/seller/${sellerId}`)
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [sellerId]);

  if (loading) return <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Загрузка рейтинга...</div>;
  if (!data) return null;

  const { total, avgRating, breakdown, reviews } = data;

  if (compact) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.875rem' }}>
        <Stars value={Math.round(avgRating || 0)} size="0.875rem" />
        {avgRating ? <span style={{ fontWeight: 600 }}>{avgRating.toFixed(1)}</span> : null}
        <span style={{ color: 'var(--text-muted)' }}>({total})</span>
      </span>
    );
  }

  return (
    <div>
      {/* Summary */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        {avgRating ? (
          <>
            <span style={{ fontSize: '2rem', fontWeight: 700, color: '#f59e0b', lineHeight: 1 }}>{avgRating.toFixed(1)}</span>
            <div>
              <Stars value={Math.round(avgRating)} size="1.1rem" />
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>{total} {total === 1 ? 'отзыв' : total < 5 ? 'отзыва' : 'отзывов'}</p>
            </div>
          </>
        ) : (
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>⭐ Нет оценок пока</p>
        )}
      </div>

      {/* Bar breakdown */}
      {total > 0 && (
        <div style={{ marginBottom: '0.75rem' }}>
          {[5,4,3,2,1].map(n => {
            const count = breakdown[n] || 0;
            const pct = total > 0 ? (count / total) * 100 : 0;
            return (
              <div key={n} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '3px' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', width: '8px' }}>{n}</span>
                <span style={{ color: '#f59e0b', fontSize: '0.75rem' }}>★</span>
                <div style={{ flex: 1, height: '6px', background: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: '#f59e0b', borderRadius: '3px', transition: 'width 0.3s' }} />
                </div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', width: '14px', textAlign: 'right' }}>{count}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Reviews */}
      {reviews.length > 0 && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
          {(showAll ? reviews : reviews.slice(0, 2)).map((r, i) => (
            <div key={i} style={{ marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: i < (showAll ? reviews.length : Math.min(2, reviews.length)) - 1 ? '1px solid var(--border)' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{r.reviewer_name}</span>
                <Stars value={r.rating} size="0.8rem" />
              </div>
              {r.listing_title && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Объявление: {r.listing_title}</p>}
              {r.comment && <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{r.comment}</p>}
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{new Date(r.created_at).toLocaleDateString('ru-RU')}</p>
            </div>
          ))}
          {reviews.length > 2 && (
            <button className="btn btn-secondary btn-sm" onClick={() => setShowAll(v => !v)}>
              {showAll ? 'Свернуть' : `Показать все ${reviews.length} отзыва`}
            </button>
          )}
        </div>
      )}

      {/* Leave review form */}
      {canReview && (
        <RatingForm sellerId={sellerId} listingId={listingId} onSubmitted={() => { setSubmitted(true); load(); }} />
      )}
    </div>
  );
}
