import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuthStore } from '../store/authStore';
import SellerRating from '../components/listings/SellerRating';
import toast from 'react-hot-toast';

const conditionBadge = (val) => {
  const map = {
    good:    ['✅', '#166534', '#dcfce7'],
    medium:  ['⚠️', '#92400e', '#fef3c7'],
    bad:     ['❌', '#991b1b', '#fee2e2'],
    unknown: ['❓', '#6b7280', '#f3f4f6'],
    na:      ['➖', '#6b7280', '#f3f4f6'],
  };
  const [icon, color, bg] = map[val] || map.unknown;
  return (
    <span style={{ display:'inline-flex', alignItems:'center', gap:'3px', fontSize:'0.75rem',
      fontWeight:600, padding:'2px 7px', borderRadius:'4px', color, background:bg }}>
      {icon} {val === 'good' ? 'Хорошее' : val === 'medium' ? 'Среднее' :
               val === 'bad' ? 'Плохое' : val === 'na' ? 'Н/П' : 'Неизвестно'}
    </span>
  );
};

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

export default function ListingPage() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [listing,   setListing]   = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [fairPrice, setFairPrice] = useState(null);
  const [isFav,     setIsFav]     = useState(false);
  const [deleting,  setDeleting]  = useState(false);

  useEffect(() => {
    setLoading(true);
    api.get(`/listings/${id}`)
      .then(r => {
        setListing(r.data);
        setIsFav(r.data.is_favorite || false);
        const s = r.data.specs;
        if (s?.brand && s?.model) {
          api.get(`/prices/fair?brand=${encodeURIComponent(s.brand)}&model=${encodeURIComponent(s.model)}`)
            .then(p => setFairPrice(p.data)).catch(() => {});
        }
      })
      .catch(() => navigate('/'))
      .finally(() => setLoading(false));
  }, [id]);

  const toggleFav = async () => {
    if (!user) { toast.error('Войдите, чтобы добавить в избранное'); return; }
    try {
      const r = await api.post(`/listings/${id}/favorite`);
      setIsFav(r.data.favorited);
      toast.success(r.data.favorited ? 'Добавлено в избранное' : 'Убрано из избранного');
    } catch { toast.error('Ошибка'); }
  };

  const handleDelete = async () => {
    const ok = await confirmToast('Удалить объявление? Это необратимо.');
    if (!ok) return;
    setDeleting(true);
    try {
      await api.delete(`/listings/${id}`);
      toast.success('Объявление удалено');
      navigate('/');
    } catch { toast.error('Ошибка'); setDeleting(false); }
  };

  if (loading) return <div className="loading-center"><div className="spinner"/></div>;
  if (!listing) return null;

  const isOwner = user?.id === listing.seller_id;
  const isAdmin = user?.role === 'admin';
  const images  = listing.images || [];

  return (
    <div className="page">
      <div className="container">
        {/* Breadcrumb */}
        <div style={{ marginBottom:'1rem', fontSize:'0.875rem', color:'var(--text-muted)' }}>
          <Link to="/">Главная</Link> → <span>{listing.category_name}</span> → <span>{listing.title}</span>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 360px', gap:'2rem', alignItems:'start' }}>

          {/* ── Left column ─────────────────────────── */}
          <div>
            {/* Gallery */}
            <div style={{ background:'var(--earth-100)', borderRadius:'var(--radius-lg)',
              aspectRatio:'16/10', overflow:'hidden', marginBottom:'0.75rem',
              display:'flex', alignItems:'center', justifyContent:'center' }}>
              {images[activeImg] ? (
                <img src={images[activeImg].url} alt={listing.title}
                  style={{ width:'100%', height:'100%', objectFit:'cover' }} />
              ) : (
                <span style={{ fontSize:'5rem', opacity:0.3 }}>🚜</span>
              )}
            </div>
            {images.length > 1 && (
              <div style={{ display:'flex', gap:'0.5rem', flexWrap:'wrap', marginBottom:'1rem' }}>
                {images.map((img, i) => (
                  <div key={img.id} onClick={() => setActiveImg(i)} style={{
                    width:'72px', height:'54px', borderRadius:'6px', overflow:'hidden',
                    cursor:'pointer',
                    border:`2px solid ${i === activeImg ? 'var(--green-400)' : 'var(--border)'}`,
                    flexShrink:0 }}>
                    <img src={img.url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                  </div>
                ))}
              </div>
            )}

            {/* Video */}
            {listing.video_filename && (
              <div style={{ marginBottom:'1.5rem' }}>
                <h2 style={{ fontSize:'1.2rem', marginBottom:'0.75rem' }}>🎬 Видео</h2>
                <video src={`/uploads/${listing.video_filename}`} controls
                  style={{ width:'100%', maxHeight:'400px', borderRadius:'var(--radius-lg)',
                    background:'#000', display:'block' }}>
                  Ваш браузер не поддерживает плеер.
                </video>
              </div>
            )}

            {/* Specs */}
            {listing.specs && (
              <div style={{ marginBottom:'1.5rem' }}>
                <h2 style={{ fontSize:'1.2rem', marginBottom:'1rem' }}>Характеристики</h2>
                <table style={{ width:'100%', borderCollapse:'collapse' }}>
                  <tbody>
                    {[
                      ['Бренд',       listing.specs.brand],
                      ['Модель',      listing.specs.model],
                      ['Год выпуска', listing.specs.year],
                      ['Моточасы',    listing.specs.engine_hours ? `${listing.specs.engine_hours} м/ч` : null],
                      ['Мощность',    listing.specs.power_hp     ? `${listing.specs.power_hp} л.с.`   : null],
                      ['Масса',       listing.specs.weight_kg    ? `${listing.specs.weight_kg} кг`    : null],
                      ['Топливо',     listing.specs.fuel_type],
                      ['Трансмиссия', listing.specs.transmission],
                    ].filter(([,v]) => v).map(([label, value]) => (
                      <tr key={label} style={{ borderBottom:'1px solid var(--border)' }}>
                        <td style={{ padding:'0.625rem 0.75rem', background:'var(--earth-50)',
                          fontWeight:500, fontSize:'0.875rem', color:'var(--text-secondary)', width:'40%' }}>
                          {label}
                        </td>
                        <td style={{ padding:'0.625rem 0.75rem', fontSize:'0.9rem' }}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Description */}
            <div style={{ marginBottom:'1.5rem' }}>
              <h2 style={{ fontSize:'1.2rem', marginBottom:'1rem' }}>Описание</h2>
              <p style={{ lineHeight:1.7, whiteSpace:'pre-wrap', color:'var(--text-secondary)' }}>
                {listing.description}
              </p>
            </div>

            {/* Condition checklist */}
            {listing.checklist && (
              <div style={{ marginBottom:'1.5rem', background:'#f0faf0', padding:'1.25rem',
                borderRadius:'var(--radius-lg)', border:'1px solid var(--green-200)' }}>
                <h2 style={{ fontSize:'1.2rem', marginBottom:'1rem', color:'var(--green-700)' }}>
                  ✅ Честный чек-лист состояния
                </h2>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:'0.75rem' }}>
                  {[
                    ['Двигатель',  listing.checklist.engine_condition],
                    ['Гидравлика', listing.checklist.hydraulics_condition],
                    ['Кузов',      listing.checklist.body_condition],
                    ['Электрика',  listing.checklist.electrics_condition],
                    ['Шины',       listing.checklist.tires_condition],
                  ].map(([label, val]) => (
                    <div key={label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                      <span style={{ fontSize:'0.875rem', color:'var(--text-secondary)' }}>{label}</span>
                      {conditionBadge(val)}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop:'0.875rem', display:'flex', gap:'1rem', flexWrap:'wrap' }}>
                  <span style={{ fontSize:'0.875rem' }}>
                    {listing.checklist.has_defects ? '❌ Есть дефекты' : '✅ Дефектов нет'}
                  </span>
                  <span style={{ fontSize:'0.875rem' }}>
                    {listing.checklist.has_service_history ? '📋 Есть история ТО' : '❓ ТО неизвестно'}
                  </span>
                </div>
                {listing.checklist.defects_description && (
                  <p style={{ marginTop:'0.75rem', fontSize:'0.875rem', color:'var(--text-secondary)',
                    background:'#fde8e8', padding:'0.625rem', borderRadius:'6px' }}>
                    <strong>Дефекты:</strong> {listing.checklist.defects_description}
                  </p>
                )}
                {listing.checklist.service_notes && (
                  <p style={{ marginTop:'0.5rem', fontSize:'0.875rem', color:'var(--text-secondary)' }}>
                    <strong>ТО:</strong> {listing.checklist.service_notes}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ── Right column ────────────────────────── */}
          <div style={{ position:'sticky', top:'80px' }}>

            {/* Price card */}
            <div className="card" style={{ marginBottom:'1rem' }}>
              <div className="card-body">
                {listing.is_featured && (
                  <div style={{ background:'var(--gold)', color:'var(--earth-900)',
                    padding:'0.25rem 0.75rem', borderRadius:'4px', fontSize:'0.75rem',
                    fontWeight:700, display:'inline-block', marginBottom:'0.75rem' }}>
                    ★ Топ объявление
                  </div>
                )}
                <div className="price-tag" style={{ fontSize:'2rem', display:'block', marginBottom:'0.25rem' }}>
                  {new Intl.NumberFormat('ru-RU').format(listing.price)} ₽
                </div>

                {fairPrice && (
                  <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:'0.875rem',
                    background:'var(--earth-50)', padding:'0.5rem 0.75rem', borderRadius:'6px' }}>
                    Средняя по рынку: <strong>{new Intl.NumberFormat('ru-RU').format(fairPrice.avgPrice)} ₽</strong>
                    <br/>Диапазон: {new Intl.NumberFormat('ru-RU').format(fairPrice.minPrice)} — {new Intl.NumberFormat('ru-RU').format(fairPrice.maxPrice)} ₽
                  </div>
                )}

                <p style={{ color:'var(--text-muted)', fontSize:'0.875rem', marginBottom:'1rem' }}>
                  📍 {listing.location}{listing.region ? `, ${listing.region}` : ''}
                </p>

                <button onClick={toggleFav} className="btn btn-secondary"
                  style={{ width:'100%', marginBottom:'0.75rem',
                    background: isFav ? '#fde8e8' : undefined,
                    color:      isFav ? 'var(--rust)' : undefined }}>
                  {isFav ? '❤️ В избранном' : '🤍 В избранное'}
                </button>

                {(isOwner || isAdmin) && (
                  <div style={{ display:'flex', gap:'0.5rem', paddingTop:'0.75rem',
                    borderTop:'1px solid var(--border)' }}>
                    <Link to={`/listings/${id}/edit`} className="btn btn-secondary btn-sm" style={{ flex:1 }}>
                      ✏️ Редактировать
                    </Link>
                    <button onClick={handleDelete} disabled={deleting}
                      className="btn btn-danger btn-sm" style={{ flex:1 }}>
                      🗑 Удалить
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Seller card */}
            <div className="card" style={{ marginBottom:'1rem' }}>
              <div className="card-body">
                <h3 style={{ fontSize:'0.95rem', marginBottom:'0.75rem', fontFamily:'inherit' }}>
                  👤 Продавец
                </h3>
                <p style={{ fontWeight:600, marginBottom:'0.25rem' }}>{listing.seller_name}</p>
                <p style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginBottom:'0.5rem' }}>
                  На сайте с {new Date(listing.seller_since).toLocaleDateString('ru-RU', { month:'long', year:'numeric' })}
                </p>

                {/* Compact rating */}
                <div style={{ marginBottom:'0.875rem' }}>
                  <SellerRating sellerId={listing.seller_id} compact />
                </div>

                {/* Contacts */}
                {user ? (
                  <div style={{ display:'flex', flexDirection:'column', gap:'0.5rem' }}>
                    {listing.seller_phone && (
                      <a href={`tel:${listing.seller_phone}`} className="btn btn-primary"
                        style={{ justifyContent:'center' }}>
                        📞 {listing.seller_phone}
                      </a>
                    )}
                    {listing.seller_email && (
                      <a href={`mailto:${listing.seller_email}`} className="btn btn-secondary"
                        style={{ justifyContent:'center' }}>
                        ✉️ {listing.seller_email}
                      </a>
                    )}
                    {!listing.seller_phone && !listing.seller_email && (
                      <p style={{ fontSize:'0.8rem', color:'var(--text-muted)', textAlign:'center' }}>
                        Продавец не указал контакты
                      </p>
                    )}
                  </div>
                ) : (
                  <Link to="/login" className="btn btn-secondary"
                    style={{ display:'block', textAlign:'center' }}>
                    🔒 Войдите, чтобы увидеть контакты
                  </Link>
                )}

                <p style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginTop:'0.75rem', textAlign:'center' }}>
                  👁 {listing.views_count} просмотров
                </p>
              </div>
            </div>

            {/* Full rating block */}
            <div className="card">
              <div className="card-body">
                <h3 style={{ fontSize:'0.95rem', marginBottom:'1rem', fontFamily:'inherit' }}>
                  ⭐ Рейтинг продавца
                </h3>
                <SellerRating sellerId={listing.seller_id} listingId={listing.id} />
              </div>
            </div>

            <p style={{ fontSize:'0.75rem', color:'var(--text-muted)', textAlign:'center', marginTop:'0.75rem' }}>
              Опубликовано: {new Date(listing.created_at).toLocaleDateString('ru-RU')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
