import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import EmailVerificationBanner from './EmailVerificationBanner';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import { useState, useEffect, useRef } from 'react';

export default function Layout() {
  const { user, logout, isAdmin } = useAuthStore();
  const navigate   = useNavigate();
  const location   = useLocation();
  const [menuOpen,   setMenuOpen]   = useState(false);
  const [burgerOpen, setBurgerOpen] = useState(false);
  const menuRef   = useRef(null);
  const burgerRef = useRef(null);

  // Close desktop dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close mobile menu on outside click
  useEffect(() => {
    const handler = (e) => {
      if (burgerRef.current && !burgerRef.current.contains(e.target)) setBurgerOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close both menus on route change
  useEffect(() => { setMenuOpen(false); setBurgerOpen(false); }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    toast.success('Вы вышли из системы');
    navigate('/');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{
        background: 'var(--earth-800)', color: 'white',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)', position: 'sticky', top: 0, zIndex: 100
      }}>
        <div className="container" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0.875rem 1.5rem'
        }}>
          {/* Logo */}
          <Link to="/" style={{
            color: 'white', textDecoration: 'none',
            fontFamily: "'Playfair Display', serif", fontSize: '1.5rem', fontWeight: 700,
            display: 'flex', alignItems: 'center', gap: '0.5rem'
          }}>
            🌾 AgroMarket
          </Link>

          {/* ── Desktop nav ── */}
          <nav className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Link to="/advisor" style={{ color: 'var(--earth-200)', fontSize: '0.9rem', fontWeight: 500 }}>
              🔍 Подбор техники
            </Link>

            {user ? (
              <>
                <Link to="/listings/new" className="btn btn-primary btn-sm">+ Разместить</Link>

                <div style={{ position: 'relative' }} ref={menuRef}>
                  <button onClick={() => setMenuOpen(v => !v)} style={{
                    background: 'var(--earth-700)', color: 'white', border: 'none',
                    padding: '0.4rem 0.875rem', borderRadius: 'var(--radius)',
                    cursor: 'pointer', fontSize: '0.875rem', fontFamily: 'inherit'
                  }}>
                    {user.name} ▾
                  </button>
                  {menuOpen && (
                    <div style={{
                      position: 'absolute', right: 0, top: '100%', marginTop: '0.5rem',
                      background: 'white', border: '1px solid var(--border)',
                      borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)',
                      minWidth: '185px', zIndex: 200
                    }} onClick={() => setMenuOpen(false)}>
                      <Link to="/account"       style={menuItemStyle}>🏠 Личный кабинет</Link>
                      <Link to="/profile"       style={menuItemStyle}>👤 Мои объявления</Link>
                      <Link to="/favorites"     style={menuItemStyle}>❤️ Избранное</Link>
                      <Link to="/subscriptions" style={menuItemStyle}>🔔 Подписки</Link>
                      <Link to="/sales-history" style={menuItemStyle}>💰 История продаж</Link>
                      {isAdmin() && <Link to="/admin" style={menuItemStyle}>⚙️ Админ панель</Link>}
                      <hr style={{ margin: '0.25rem 0', borderColor: 'var(--border)' }} />
                      <button onClick={handleLogout} style={{
                        ...menuItemStyle, background: 'none', border: 'none',
                        width: '100%', textAlign: 'left', cursor: 'pointer', color: 'var(--rust)'
                      }}>→ Выйти</button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login"    style={{ color: 'var(--earth-200)', fontSize: '0.9rem' }}>Войти</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Регистрация</Link>
              </>
            )}
          </nav>

          {/* ── Burger button (mobile only) ── */}
          <button
            className="burger-btn"
            onClick={() => setBurgerOpen(v => !v)}
            aria-label="Меню"
            style={{
              display: 'none',
              background: 'none', border: 'none', cursor: 'pointer',
              padding: '0.25rem', flexDirection: 'column', gap: '5px'
            }}
          >
            <span style={burgerLine(burgerOpen, 'top')} />
            <span style={burgerLine(burgerOpen, 'mid')} />
            <span style={burgerLine(burgerOpen, 'bot')} />
          </button>
        </div>

        {/* ── Mobile drawer ── */}
        {burgerOpen && (
          <div ref={burgerRef} style={{
            background: 'var(--earth-900)', borderTop: '1px solid var(--earth-700)',
            padding: '0.75rem 1.5rem 1.25rem'
          }}>
            <Link to="/advisor" style={mobileLink}>🔍 Подбор техники</Link>

            {user ? (
              <>
                <Link to="/listings/new"  style={mobileLink}>+ Разместить объявление</Link>
                <Link to="/account"       style={mobileLink}>🏠 Личный кабинет</Link>
                <Link to="/profile"       style={mobileLink}>👤 Мои объявления</Link>
                <Link to="/favorites"     style={mobileLink}>❤️ Избранное</Link>
                <Link to="/subscriptions" style={mobileLink}>🔔 Подписки</Link>
                <Link to="/sales-history" style={mobileLink}>💰 История продаж</Link>
                {isAdmin() && <Link to="/admin" style={mobileLink}>⚙️ Админ панель</Link>}
                <hr style={{ borderColor: 'var(--earth-700)', margin: '0.5rem 0' }} />
                <div style={{ ...mobileLink, color: 'var(--earth-400)', fontSize: '0.8rem' }}>
                  {user.email}
                </div>
                <button onClick={handleLogout} style={{
                  ...mobileLink, background: 'none', border: 'none',
                  cursor: 'pointer', color: '#f87171', width: '100%', textAlign: 'left'
                }}>→ Выйти</button>
              </>
            ) : (
              <>
                <Link to="/login"    style={mobileLink}>Войти</Link>
                <Link to="/register" style={{ ...mobileLink, color: '#86efac', fontWeight: 600 }}>
                  Зарегистрироваться
                </Link>
              </>
            )}
          </div>
        )}
      </header>

      <EmailVerificationBanner />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer style={{ background: 'var(--earth-900)', color: 'var(--earth-300)', padding: '2rem 0', marginTop: 'auto' }}>
        <div className="container" style={{ textAlign: 'center', fontSize: '0.875rem' }}>
          <p>🌾 AgroMarket — Техника для малых хозяйств и частных фермеров</p>
          <p style={{ marginTop: '0.5rem', color: 'var(--earth-500)' }}>
            Мотоблоки · Мини-тракторы · Компактные экскаваторы · Навесное оборудование
          </p>
        </div>
      </footer>
    </div>
  );
}

const menuItemStyle = {
  display: 'block', padding: '0.625rem 1rem',
  color: 'var(--text-primary)', textDecoration: 'none', fontSize: '0.875rem'
};

const mobileLink = {
  display: 'block', padding: '0.625rem 0',
  color: 'var(--earth-100)', textDecoration: 'none',
  fontSize: '0.95rem', borderBottom: '1px solid var(--earth-800)'
};

function burgerLine(open, pos) {
  const base = {
    display: 'block', width: '22px', height: '2px',
    background: 'white', borderRadius: '2px',
    transition: 'transform 0.2s, opacity 0.2s'
  };
  if (open) {
    if (pos === 'top') return { ...base, transform: 'translateY(7px) rotate(45deg)' };
    if (pos === 'mid') return { ...base, opacity: 0 };
    if (pos === 'bot') return { ...base, transform: 'translateY(-7px) rotate(-45deg)' };
  }
  return base;
}
