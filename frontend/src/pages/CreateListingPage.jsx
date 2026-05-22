import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import ListingForm from '../components/listings/ListingForm';
import toast from 'react-hot-toast';

export default function CreateListingPage() {
  const navigate = useNavigate();
  const [loading, setLoading]     = useState(false);
  const [listingId, setListingId] = useState(null);
  const [images, setImages]       = useState([]);
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (data) => {
    setLoading(true);
    try {
      const { data: result } = await api.post('/listings', data);
      setListingId(result.id);
      toast.success('Объявление создано! Теперь добавьте фото.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка создания');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    const formData = new FormData();
    files.forEach(f => formData.append('images', f));
    try {
      const { data } = await api.post(`/listings/${listingId}/images`, formData);
      setImages(prev => [...prev, ...data]);
      toast.success('Фото загружены');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка загрузки фото');
    } finally {
      setUploading(false);
      // Reset file input
      e.target.value = '';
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
            <div style={{ background: 'var(--green-100)', border: '1px solid var(--green-200)',
              padding: '1rem', borderRadius: 'var(--radius)', marginBottom: '1.5rem' }}>
              ✅ Объявление создано! Добавьте фотографии (необязательно, но рекомендуется).
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ marginBottom: '0.75rem' }}>Фотографии</h3>
              <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                {uploading ? '⏳ Загрузка...' : '📷 Добавить фото (до 10 шт., 5MB каждое)'}
                <input type="file" accept="image/*" multiple hidden onChange={handleImageUpload} disabled={uploading} />
              </label>

              {images.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem' }}>
                  {images.map(img => (
                    <div key={img.id} style={{
                      width: '80px', height: '60px', borderRadius: '6px', overflow: 'hidden',
                      border: img.is_main ? '2px solid var(--green-400)' : '1px solid var(--border)'
                    }}>
                      <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button className="btn btn-primary btn-lg"
                onClick={() => navigate(`/listings/${listingId}`)}>
                Перейти к объявлению →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
