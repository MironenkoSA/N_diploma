import { useForm } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';
import { useState } from 'react';

const formWrapper = {
  minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'var(--earth-50)', padding: '2rem'
};
const formCard = {
  background: 'white', borderRadius: 'var(--radius-lg)', padding: '2.5rem',
  border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', width: '100%', maxWidth: '420px'
};

export function LoginPage() {
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await login(data.email, data.password);
      toast.success('Добро пожаловать!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={formWrapper}>
      <div style={formCard}>
        <h1 style={{ marginBottom: '0.25rem', fontSize: '1.75rem' }}>🌾 Вход</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.75rem', fontSize: '0.9rem' }}>
          Войдите в AgroMarket
        </p>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input type="email" className={`form-input ${errors.email ? 'error' : ''}`}
              autoComplete="email"
              {...register('email', { required: 'Email обязателен' })} />
            {errors.email && <span className="form-error">{errors.email.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">Пароль</label>
            <input type="password" className={`form-input ${errors.password ? 'error' : ''}`}
              autoComplete="current-password"
              {...register('password', { required: 'Пароль обязателен' })} />
            {errors.password && <span className="form-error">{errors.password.message}</span>}
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: '0.5rem' }}>
            {loading ? '⏳ Вход...' : 'Войти'}
          </button>
        </form>

        <p style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
        <p style={{ marginTop: '0.5rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Демо-admin: admin@agromarket.local / Admin123!
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register: registerUser } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, watch, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await registerUser({ email: data.email, password: data.password, name: data.name, phone: data.phone });
      toast.success('Аккаунт создан!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка регистрации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={formWrapper}>
      <div style={formCard}>
        <h1 style={{ marginBottom: '0.25rem', fontSize: '1.75rem' }}>🌱 Регистрация</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.75rem', fontSize: '0.9rem' }}>
          Создайте аккаунт AgroMarket
        </p>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label className="form-label">Имя *</label>
            <input className={`form-input ${errors.name ? 'error' : ''}`}
              placeholder="Иван Петров"
              {...register('name', { required: 'Имя обязательно', minLength: { value: 2, message: 'Минимум 2 символа' } })} />
            {errors.name && <span className="form-error">{errors.name.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">Email *</label>
            <input type="email" className={`form-input ${errors.email ? 'error' : ''}`}
              {...register('email', { required: 'Email обязателен' })} />
            {errors.email && <span className="form-error">{errors.email.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">Телефон</label>
            <input type="tel" className="form-input" placeholder="+7 999 123 45 67"
              {...register('phone')} />
          </div>

          <div className="form-group">
            <label className="form-label">Пароль * (мин. 8 символов, заглавная буква и цифра)</label>
            <input type="password" className={`form-input ${errors.password ? 'error' : ''}`}
              autoComplete="new-password"
              {...register('password', {
                required: 'Пароль обязателен',
                minLength: { value: 8, message: 'Минимум 8 символов' },
                pattern: { value: /(?=.*[A-Z])(?=.*[0-9])/, message: 'Нужна заглавная буква и цифра' }
              })} />
            {errors.password && <span className="form-error">{errors.password.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">Подтвердите пароль *</label>
            <input type="password" className={`form-input ${errors.confirm ? 'error' : ''}`}
              autoComplete="new-password"
              {...register('confirm', {
                required: 'Подтвердите пароль',
                validate: v => v === watch('password') || 'Пароли не совпадают'
              })} />
            {errors.confirm && <span className="form-error">{errors.confirm.message}</span>}
          </div>

          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.625rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                style={{ marginTop: '3px', flexShrink: 0, width: '16px', height: '16px', cursor: 'pointer' }}
                {...register('consent', {
                  required: 'Необходимо согласие с политикой обработки данных'
                })}
              />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Я ознакомлен(а) и согласен(на) с{' '}
                <span style={{ color: 'var(--green-600)', textDecoration: 'underline', cursor: 'pointer' }}>
                  политикой обработки персональных данных
                </span>{' '}
                и даю согласие на их обработку в соответствии с Федеральным законом №152-ФЗ «О персональных данных»
              </span>
            </label>
            {errors.consent && (
              <span className="form-error" style={{ display: 'block', marginTop: '0.25rem' }}>
                {errors.consent.message}
              </span>
            )}
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary btn-lg" style={{ width: '100%' }}>
            {loading ? '⏳ Регистрация...' : 'Создать аккаунт'}
          </button>
        </form>

        <p style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
