import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import ListingForm from '../components/listings/ListingForm';
import toast from 'react-hot-toast';

export default function EditListingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initialData, setInitialData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    api.get(`/listings/${id}`).then(r => {
      const l = r.data;
      setInitialData({
        title: l.title, description: l.description, price: l.price,
        location: l.location, region: l.region, categoryId: l.category_id,
        videoUrl: l.video_url, status: l.status,
        specs: l.specs ? {
          brand: l.specs.brand, model: l.specs.model, year: l.specs.year,
          engineHours: l.specs.engine_hours, powerHp: l.specs.power_hp,
          weightKg: l.specs.weight_kg, fuelType: l.specs.fuel_type,
          transmission: l.specs.transmission
        } : {},
        checklist: l.checklist ? {
          engineCondition: l.checklist.engine_condition || 'unknown',
          hydraulicsCondition: l.checklist.hydraulics_condition || 'unknown',
          wearLevel: l.checklist.wear_level || 'unknown',
          bodyCondition: l.checklist.body_condition || 'unknown',
          electricsCondition: l.checklist.electrics_condition || 'unknown',
          tiresCondition: l.checklist.tires_condition || 'unknown',
          hasDefects: l.checklist.has_defects || false,
          hasServiceHistory: l.checklist.has_service_history || false,
          defectsDescription: l.checklist.defects_description || '',
          serviceNotes: l.checklist.service_notes || '',
        } : {}
      });
    }).finally(() => setPageLoading(false));
  }, [id]);

  const handleSubmit = async (data) => {
    setLoading(true);
    try {
      await api.put(`/listings/${id}`, data);
      toast.success('Объявление обновлено');
      navigate(`/listings/${id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка обновления');
    } finally {
      setLoading(false);
    }
  };

  if (pageLoading) return <div className="loading-center"><div className="spinner"/></div>;

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: '860px' }}>
        <h1 style={{ marginBottom: '1.5rem' }}>Редактировать объявление</h1>
        {initialData && <ListingForm initialData={initialData} onSubmit={handleSubmit} loading={loading} />}
      </div>
    </div>
  );
}
