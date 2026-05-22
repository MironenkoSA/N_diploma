import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import api from '../utils/api';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setStatus('error');
      setMessage('Токен не найден в ссылке.');
      return;
    }
    api.get(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(() => setStatus('success'))
      .catch(err => {
        setStatus('error');
        setMessage(err.response?.data?.error || 'Ошибка подтверждения');
      });
  }, []);

  return (
    <div style={{
      minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--earth-50)', padding: '2rem'
    }}>
      <div style={{
        background: 'white', borderRadius: 'var(--radius-lg)', padding: '3rem 2.5rem',
        border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)',
        maxWidth: '460px', width: '100%', textAlign: 'center'
      }}>
        {status === 'loading' && (
          <>
            <div className="spinner" style={{ margin: '0 auto 1.5rem' }} />
            <p style={{ color: 'var(--text-muted)' }}>Подтверждаем email…</p>
          </>
        )}

        {status === 'success' && (
          <>
            <p style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>✅</p>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', color: 'var(--green-700)' }}>
              Email подтверждён!
            </h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
              Теперь у вас полный доступ ко всем функциям AgroMarket.
            </p>
            <Link to="/" className="btn btn-primary btn-lg">На главную</Link>
          </>
        )}

        {status === 'error' && (
          <>
            <p style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>❌</p>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', color: 'var(--rust)' }}>
              Не удалось подтвердить
            </h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>{message}</p>
            <Link to="/" className="btn btn-secondary">На главную</Link>
          </>
        )}
      </div>
    </div>
  );
}
