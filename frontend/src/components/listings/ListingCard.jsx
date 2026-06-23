import { Link } from 'react-router-dom';

const conditionLabel = { good: 'Хорошее', medium: 'Среднее', bad: 'Плохое', unknown: 'Неизвестно' };

function ConditionScore({ score }) {
  if (score === null || score === undefined) return null;
  const pct = Math.min(100, Math.round((score / 10) * 100));
  const color = score >= 7 ? 'var(--green-400)' : score >= 4 ? 'var(--gold)' : 'var(--rust)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
      <div style={{
        height: '6px', width: '60px', background: 'var(--earth-200)', borderRadius: '3px', overflow: 'hidden'
      }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: '3px' }} />
      </div>
      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        {score >= 7 ? 'Хор.' : score >= 4 ? 'Норм.' : 'Плохое'}
      </span>
    </div>
  );
}

export default function ListingCard({ listing }) {
  const img = listing.main_image
    ? (listing.main_image.startsWith('/') ? listing.main_image : `/${listing.main_image}`)
    : null;

  return (
    <Link to={`/listings/${listing.id}`} style={{ textDecoration: 'none' }}>
      <div className="card" style={{ height: '100%' }}>
        <div style={{
          aspectRatio: '16/10', overflow: 'hidden', background: 'var(--earth-100)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'
        }}>
          {img ? (
            <img src={img} alt={listing.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <span style={{ fontSize: '3rem', opacity: 0.4 }}>🚜</span>
          )}
          {listing.is_featured && (
            <div style={{
              position: 'absolute', top: '0.5rem', left: '0.5rem',
              background: 'var(--gold)', color: 'var(--earth-900)',
              padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700
            }}>★ Топ</div>
          )}
          <div style={{
            position: 'absolute', bottom: '0.5rem', right: '0.5rem',
            background: 'rgba(0,0,0,0.55)', color: 'white', padding: '0.2rem 0.5rem',
            borderRadius: '4px', fontSize: '0.7rem'
          }}>
            {listing.category_name}
          </div>
        </div>

        <div className="card-body">
          <h3 style={{ fontSize: '0.95rem', fontFamily: 'inherit', fontWeight: 600, marginBottom: '0.5rem',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
          }}>
            {listing.title}
          </h3>

          {(listing.brand || listing.model) && (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              {[listing.brand, listing.model, listing.year && `${listing.year} г.`].filter(Boolean).join(' · ')}
              {listing.engine_hours && ` · ${listing.engine_hours} м/ч`}
            </p>
          )}

          <ConditionScore score={listing.overall_score} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '0.75rem' }}>
            <span className="price-tag">
              {new Intl.NumberFormat('ru-RU').format(listing.price)} ₽
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              📍 {listing.location}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
