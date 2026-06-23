import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function AccountPage() {
  const { user, login } = useAuthStore();

  // Profile form
  const [name,  setName]  = useState(user?.name  || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd,     setNewPwd]     = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd,  setSavingPwd]  = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Имя не может быть пустым'); return; }
    setSavingProfile(true);
    try {
      await api.put('/profile', { name: name.trim(), phone: phone.trim() || null });
      toast.success('Профиль обновлён');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка сохранения');
    } finally { setSavingProfile(false); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (newPwd.length < 8)        { toast.error('Пароль минимум 8 символов'); return; }
    if (!/[A-Z]/.test(newPwd))    { toast.error('Нужна заглавная буква'); return; }
    if (!/[0-9]/.test(newPwd))    { toast.error('Нужна цифра'); return; }
    if (newPwd !== confirmPwd)    { toast.error('Пароли не совпадают'); return; }
    setSavingPwd(true);
    try {
      await api.post('/profile/password', { currentPassword: currentPwd, newPassword: newPwd });
      toast.success('Пароль изменён');
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка смены пароля');
    } finally { setSavingPwd(false); }
  };

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: '600px' }}>
        <h1 style={{ marginBottom: '2rem' }}>👤 Личный кабинет</h1>

        {/* Info block */}
        <div style={{
          background: 'var(--earth-50)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)', padding: '1.25rem', marginBottom: '1.5rem',
          display: 'flex', alignItems: 'center', gap: '1rem'
        }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '50%',
            background: 'var(--green-500)', color: 'white',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.5rem', fontWeight: 700, flexShrink: 0
          }}>
            {(user?.name || '?')[0].toUpperCase()}
          </div>
          <div>
            <p style={{ fontWeight: 700, fontSize: '1.1rem' }}>{user?.name}</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>{user?.email}</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.2rem' }}>
              Роль: {user?.role === 'admin' ? '⚙️ Администратор' : '👤 Пользователь'}
            </p>
          </div>
        </div>

        {/* Edit profile */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-body">
            <h3 style={{ fontSize: '1rem', marginBottom: '1.25rem', color: 'var(--earth-700)' }}>
              ✏️ Основные данные
            </h3>
            <form onSubmit={saveProfile}>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" value={user?.email || ''} disabled
                  style={{ opacity: 0.6, cursor: 'not-allowed' }} />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Email изменить нельзя
                </span>
              </div>
              <div className="form-group">
                <label className="form-label">Имя *</label>
                <input className="form-input" value={name}
                  onChange={e => setName(e.target.value)} placeholder="Иван Петров" />
              </div>
              <div className="form-group">
                <label className="form-label">Телефон</label>
                <input className="form-input" value={phone}
                  onChange={e => setPhone(e.target.value)} placeholder="+7 999 123 45 67" />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Отображается покупателям если включено в настройках контактов
                </span>
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? '⏳ Сохранение...' : 'Сохранить'}
              </button>
            </form>
          </div>
        </div>

        {/* Change password */}
        <div className="card">
          <div className="card-body">
            <h3 style={{ fontSize: '1rem', marginBottom: '1.25rem', color: 'var(--earth-700)' }}>
              🔒 Смена пароля
            </h3>
            <form onSubmit={savePassword}>
              <div className="form-group">
                <label className="form-label">Текущий пароль</label>
                <input type="password" className="form-input" value={currentPwd}
                  onChange={e => setCurrentPwd(e.target.value)} autoComplete="current-password" />
              </div>
              <div className="form-group">
                <label className="form-label">Новый пароль</label>
                <input type="password" className="form-input" value={newPwd}
                  onChange={e => setNewPwd(e.target.value)} autoComplete="new-password"
                  placeholder="Мин. 8 символов, заглавная буква и цифра" />
              </div>
              <div className="form-group">
                <label className="form-label">Подтвердите новый пароль</label>
                <input type="password" className="form-input" value={confirmPwd}
                  onChange={e => setConfirmPwd(e.target.value)} autoComplete="new-password" />
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingPwd || !currentPwd || !newPwd}>
                {savingPwd ? '⏳ Сохранение...' : 'Изменить пароль'}
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}
