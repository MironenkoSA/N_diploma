import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';
import toast from 'react-hot-toast';

export default function EmailVerificationBanner() {
  const { user } = useAuthStore();
  const [sending, setSending] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Don't show if: not logged in, already verified, or manually dismissed
  if (!user || user.emailVerified || dismissed) return null;

  const handleResend = async () => {
    setSending(true);
    try {
      await api.post('/auth/resend-verification');
      toast.success('Письмо отправлено! Проверьте почту.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Не удалось отправить письмо');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{
      background: '#fffbeb', borderBottom: '1px solid #fcd34d',
      padding: '0.625rem 1rem',
    }}>
      <div className="container" style={{
        display: 'flex', alignItems: 'center', gap: '1rem',
        flexWrap: 'wrap', justifyContent: 'space-between'
      }}>
        <span style={{ fontSize: '0.875rem', color: '#92400e' }}>
          ⚠️ Подтвердите email <strong>{user.email}</strong>, чтобы получить полный доступ
        </span>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
          <button
            onClick={handleResend}
            disabled={sending}
            className="btn btn-sm"
            style={{
              background: '#f59e0b', color: 'white', border: 'none',
              fontSize: '0.8rem', padding: '0.3rem 0.75rem'
            }}
          >
            {sending ? '⏳ Отправка…' : '📧 Отправить письмо'}
          </button>
          <button
            onClick={() => setDismissed(true)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: '#92400e', fontSize: '1rem', padding: '0.2rem 0.4rem',
              opacity: 0.6, lineHeight: 1
            }}
            title="Скрыть"
          >✕</button>
        </div>
      </div>
    </div>
  );
}
