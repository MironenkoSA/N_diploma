import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';

const CONDITION_OPTIONS = [
  { value: 'good', label: '✅ Хорошее' },
  { value: 'medium', label: '⚠️ Среднее' },
  { value: 'bad', label: '❌ Плохое' },
  { value: 'unknown', label: '❓ Неизвестно' },
];

const NA_OPTIONS = [...CONDITION_OPTIONS, { value: 'na', label: '➖ Н/П' }];
const WEAR_OPTIONS = [
  { value: 'low', label: '✅ Низкий' },
  { value: 'medium', label: '⚠️ Средний' },
  { value: 'high', label: '❌ Высокий' },
  { value: 'unknown', label: '❓ Неизвестно' },
];

export default function ListingForm({ initialData, onSubmit, loading }) {
  const [categories, setCategories] = useState([]);
  const { register, handleSubmit, formState: { errors }, watch, setValue } = useForm({
    defaultValues: initialData || {
      checklist: {
        engineCondition: 'unknown',
        hydraulicsCondition: 'unknown',
        wearLevel: 'unknown',
        bodyCondition: 'unknown',
        electricsCondition: 'unknown',
        tiresCondition: 'unknown',
        hasDefects: false,
        hasServiceHistory: false,
      }
    }
  });

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data)).catch(() => {});
  }, []);

  const hasDefects = watch('checklist.hasDefects');

  const fieldError = (name) => {
    const parts = name.split('.');
    let obj = errors;
    for (const p of parts) { obj = obj?.[p]; }
    return obj?.message;
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* Basic info */}
      <section style={{ marginBottom: '2rem' }}>
        <h3 style={{ marginBottom: '1rem', color: 'var(--earth-700)', fontSize: '1.1rem' }}>
          📋 Основная информация
        </h3>

        <div className="form-group">
          <label className="form-label">Заголовок *</label>
          <input className={`form-input ${fieldError('title') ? 'error' : ''}`}
            placeholder="Например: Мотоблок Нева МБ-2, дизель, 2019 г."
            {...register('title', { required: 'Обязательное поле', minLength: { value: 5, message: 'Минимум 5 символов' } })} />
          {fieldError('title') && <span className="form-error">{fieldError('title')}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Описание *</label>
          <textarea className={`form-textarea ${fieldError('description') ? 'error' : ''}`}
            rows={5} placeholder="Подробное описание состояния, истории, особенностей..."
            {...register('description', { required: 'Обязательное поле', minLength: { value: 20, message: 'Минимум 20 символов' } })} />
          {fieldError('description') && <span className="form-error">{fieldError('description')}</span>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Цена (₽) *</label>
            <input type="number" min="0" className={`form-input ${fieldError('price') ? 'error' : ''}`}
              placeholder="150000"
              {...register('price', { required: 'Обязательное поле', min: { value: 0, message: 'Цена должна быть >= 0' }, valueAsNumber: true })} />
            {fieldError('price') && <span className="form-error">{fieldError('price')}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">Категория *</label>
            <select className={`form-select ${fieldError('categoryId') ? 'error' : ''}`}
              {...register('categoryId', { required: 'Выберите категорию', valueAsNumber: true })}>
              <option value="">Выберите...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {fieldError('categoryId') && <span className="form-error">{fieldError('categoryId')}</span>}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Город / населённый пункт *</label>
            <input className="form-input" placeholder="Краснодар"
              {...register('location', { required: 'Укажите местоположение' })} />
            {fieldError('location') && <span className="form-error">{fieldError('location')}</span>}
          </div>
          <div className="form-group">
            <label className="form-label">Регион</label>
            <input className="form-input" placeholder="Краснодарский край"
              {...register('region')} />
          </div>
        </div>

      </section>

      {/* Specs */}
      <section style={{ marginBottom: '2rem', background: 'var(--earth-50)', padding: '1.5rem', borderRadius: 'var(--radius-lg)' }}>
        <h3 style={{ marginBottom: '1rem', color: 'var(--earth-700)', fontSize: '1.1rem' }}>
          🔧 Технические характеристики
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Бренд</label>
            <input className="form-input" placeholder="Kubota, Нева, МТЗ..."
              {...register('specs.brand')} />
          </div>
          <div className="form-group">
            <label className="form-label">Модель</label>
            <input className="form-input" placeholder="B2261, МБ-2..."
              {...register('specs.model')} />
          </div>
          <div className="form-group">
            <label className="form-label">Год выпуска</label>
            <input type="number" min="1970" max="2026" className="form-input" placeholder="2018"
              {...register('specs.year', { min: { value: 1970, message: 'Год от 1970' }, max: { value: 2026, message: 'Год не может быть в будущем' }, valueAsNumber: true })} />
          </div>
          <div className="form-group">
            <label className="form-label">Моточасы</label>
            <input type="number" min="0" className="form-input" placeholder="450"
              {...register('specs.engineHours', { min: { value: 0, message: 'Не может быть отрицательным' }, valueAsNumber: true })} />
          </div>
          <div className="form-group">
            <label className="form-label">Мощность (л.с.)</label>
            <input type="number" min="0" step="0.1" className="form-input" placeholder="12.5"
              {...register('specs.powerHp', { min: { value: 0, message: 'Не может быть отрицательным' }, valueAsNumber: true })} />
          </div>
          <div className="form-group">
            <label className="form-label">Масса (кг)</label>
            <input type="number" min="0" className="form-input" placeholder="500"
              {...register('specs.weightKg', { min: { value: 0, message: 'Не может быть отрицательным' }, valueAsNumber: true })} />
          </div>
          <div className="form-group">
            <label className="form-label">Тип топлива</label>
            <select className="form-select" {...register('specs.fuelType')}>
              <option value="">Выберите...</option>
              <option>Дизель</option>
              <option>Бензин</option>
              <option>Газ</option>
              <option>Электро</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Трансмиссия</label>
            <select className="form-select" {...register('specs.transmission')}>
              <option value="">Выберите...</option>
              <option>Механическая</option>
              <option>Гидростатическая</option>
              <option>Вариатор</option>
            </select>
          </div>
        </div>
      </section>

      {/* Condition Checklist */}
      <section style={{ marginBottom: '2rem', background: '#f0faf0', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1.5px solid var(--green-200)' }}>
        <h3 style={{ marginBottom: '0.25rem', color: 'var(--green-700)', fontSize: '1.1rem' }}>
          ✅ Чек-лист состояния
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
          Честное описание помогает покупателям и ускоряет продажу
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          {[
            ['checklist.engineCondition', 'Двигатель', CONDITION_OPTIONS],
            ['checklist.hydraulicsCondition', 'Гидравлика', NA_OPTIONS],
            ['checklist.bodyCondition', 'Кузов / корпус', CONDITION_OPTIONS],
            ['checklist.electricsCondition', 'Электрика', CONDITION_OPTIONS],
            ['checklist.tiresCondition', 'Шины / гусеницы', NA_OPTIONS],
          ].map(([name, label, opts]) => (
            <div key={name} className="form-group">
              <label className="form-label">{label}</label>
              <select className="form-select" {...register(name)}>
                {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          ))}

          <div className="form-group">
            <label className="form-label">Общий износ</label>
            <select className="form-select" {...register('checklist.wearLevel')}>
              {WEAR_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input type="checkbox" {...register('checklist.hasDefects')} />
            <span style={{ fontSize: '0.9rem' }}>Есть дефекты / поломки</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input type="checkbox" {...register('checklist.hasServiceHistory')} />
            <span style={{ fontSize: '0.9rem' }}>Есть история обслуживания</span>
          </label>
        </div>

        {hasDefects && (
          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label className="form-label">Описание дефектов</label>
            <textarea className="form-textarea" rows={3}
              placeholder="Опишите имеющиеся дефекты..."
              {...register('checklist.defectsDescription')} />
          </div>
        )}

        <div className="form-group" style={{ marginTop: '0.5rem' }}>
          <label className="form-label">Примечания по обслуживанию</label>
          <textarea className="form-textarea" rows={2}
            placeholder="Когда и где обслуживалась, что делалось..."
            {...register('checklist.serviceNotes')} />
        </div>
      </section>

      <div style={{ display: 'flex', gap: '1rem' }}>
        <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
          {loading ? '⏳ Сохранение...' : '✅ Сохранить объявление'}
        </button>
        <a href="/" className="btn btn-secondary btn-lg">Отмена</a>
      </div>
    </form>
  );
}
