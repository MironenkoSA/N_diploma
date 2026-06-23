import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import ListingForm from '../components/listings/ListingForm';
import ImageUploader from '../components/listings/ImageUploader';
import toast from 'react-hot-toast';

export default function CreateListingPage() {
  const navigate = useNavigate();
  const [loading, setLoading]     = useState(false);
  const [listingId, setListingId] = useState(null);
  const [images, setImages]       = useState([]);

  const handleSubmit = async (data) => {
    setLoading(true);
    try {
      const { data: result } = await api.post('/listings', data);
      setListingId(result.id);
      toast.success('Объявление создано! Добавьте фотографии.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка создания');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: '860px' }}>
        <h1 style={{ marginBottom: '1.5rem' }}>Новое объявление</h1>

        {!listingId ? (
          <ListingForm onSubmit={handleSubmit} loading={loading} />
        ) : (
          <div>
            <div style={{ background: 'var(--green-100)', border: '1px solid var(--green-300)', padding: '1rem 1.25rem', borderRadius: 'var(--radius)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '1.5rem' }}>✅</span>
              <div>
                <p style={{ fontWeight: 600, color: 'var(--green-800)' }}>Объявление создано!</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--green-700)' }}>Добавьте фотографии — объявления с фото получают в 5 раз больше просмотров</p>
              </div>
            </div>

            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div className="card-body">
                <h3 style={{ marginBottom: '1rem', fontSize: '1.05rem', color: 'var(--earth-700)' }}>📷 Фотографии и видео</h3>
                <ImageUploader listingId={listingId} onChange={setImages} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-primary btn-lg" onClick={() => navigate(`/listings/${listingId}`)}>
                {images.length > 0 ? 'Перейти к объявлению →' : 'Пропустить и перейти →'}
              </button>
              {images.length > 0 && <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{images.length} из 10 фото добавлено</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
