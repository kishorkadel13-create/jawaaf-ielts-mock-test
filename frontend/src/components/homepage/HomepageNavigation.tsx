import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import JawaafLogo from '../JawaafLogo';
import { useAuthStore } from '../../store/authStore';

const links = [
  { label: 'Home', to: '/' },
  { label: 'Features', to: '/features' },
  { label: 'Mock Tests', to: '/computer-based-ielts-mock-test' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'About Us', to: '/about-us' },
  { label: 'Contact', to: '/contact' },
];

export default function HomepageNavigation({ showDemo = false }: { showDemo?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const { isAuthenticated, profile, logout } = useAuthStore();
  const dashboard = profile?.role === 'admin' || profile?.role === 'super_admin'
    ? '/admin' : profile?.role === 'teacher' ? '/teacher' : '/dashboard';

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 72);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>('button, a')?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
      if (event.key !== 'Tab' || !dialog) return;
      const elements = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const resize = () => { if (window.matchMedia('(min-width: 1100px)').matches) setMenuOpen(false); };
    document.addEventListener('keydown', keydown);
    window.addEventListener('resize', resize);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', keydown);
      window.removeEventListener('resize', resize);
      triggerRef.current?.focus();
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const pointer = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setAccountOpen(false); accountTriggerRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('keydown', keyboard);
    };
  }, [accountOpen]);

  const signOut = async () => {
    setAccountOpen(false);
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  const accountLinks = <>
    <Link to={dashboard} onClick={() => { setAccountOpen(false); setMenuOpen(false); }}>Dashboard</Link>
    <Link to="/profile" onClick={() => { setAccountOpen(false); setMenuOpen(false); }}>Profile</Link>
    <button type="button" onClick={() => void signOut()}>Log Out</button>
  </>;

  return <header className={`jca-header ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'is-menu-open' : ''}`}>
    <div className="jca-nav-inner jca-container">
      <Link to="/" className="jca-logo" aria-label="Jawaaf IELTS home">
        <span className="jca-logo-light" aria-hidden="true"><JawaafLogo className="jca-logo-art" trimWhitespace isWhite /></span>
        <span className="jca-logo-colour" aria-hidden="true"><JawaafLogo className="jca-logo-art" trimWhitespace /></span>
      </Link>
      <nav className="jca-desktop-nav" aria-label="Main navigation">
        {links.map(({ label, to }) => <NavLink key={label} to={to} end={to === '/'}
          className={({ isActive }) => `jca-nav-link ${isActive ? 'is-active' : ''}`}>{label}</NavLink>)}
      </nav>
      <div className="jca-nav-actions">
        {showDemo && <Link to="/demo-exam" className="jca-signup mock-nav-demo">Start Free Demo</Link>}
        {isAuthenticated ? <div className="jca-account" ref={accountRef}>
          <button ref={accountTriggerRef} type="button" className="jca-account-trigger" aria-expanded={accountOpen}
            onClick={() => setAccountOpen(!accountOpen)}>{profile?.full_name || 'Account'} <ChevronDown size={16} /></button>
          {accountOpen && <div className="jca-account-panel">{accountLinks}</div>}
        </div> : <>
          <Link to="/login" className="jca-login">Log In <ArrowUpRight size={16} aria-hidden="true" /></Link>
          <Link to="/register" className="jca-signup">Sign Up <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </>}
      </div>
      <button type="button" className="jca-menu-trigger" ref={triggerRef} aria-label="Open navigation"
        aria-expanded={menuOpen} aria-controls="jca-mobile-navigation" onClick={() => setMenuOpen(true)}>
        <Menu size={24} aria-hidden="true" />
      </button>
    </div>
    {menuOpen && <div className="jca-menu-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setMenuOpen(false); }}>
      <div id="jca-mobile-navigation" ref={dialogRef} className="jca-mobile-panel" role="dialog" aria-modal="true" aria-label="Navigation">
        <button type="button" className="jca-menu-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={24} /></button>
        <nav aria-label="Mobile navigation">
          {links.map(({ label, to }) => <NavLink key={label} to={to} end={to === '/'} onClick={() => setMenuOpen(false)}>{label}</NavLink>)}
        </nav>
        <div className="jca-mobile-actions">
          {showDemo && <Link to="/demo-exam" className="jca-signup" onClick={() => setMenuOpen(false)}>Start Free Demo</Link>}
          {isAuthenticated ? accountLinks : <>
            <Link to="/login" className="jca-login" onClick={() => setMenuOpen(false)}>Log In <ArrowUpRight size={16} aria-hidden="true" /></Link>
            <Link to="/register" className="jca-signup" onClick={() => setMenuOpen(false)}>Sign Up <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </>}
        </div>
      </div>
    </div>}
  </header>;
}
