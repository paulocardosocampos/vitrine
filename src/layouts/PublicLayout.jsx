import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Store, Menu, X, LayoutDashboard, Heart, LogOut, ShieldCheck, User, MessageCircle } from 'lucide-react';
import { useAuth, useMeta, homeFor } from '../lib/auth';
import { Avatar } from '../components/ui';
import { whatsappLink } from '../lib/format';
import { RegionBanner, RegionLinks, ComingSoon } from '../components/Region';
import './layout.css';

export function Brand({ light }) {
  const meta = useMeta();
  const [name, ...rest] = (meta?.appName || 'Vitrine Araçatuba').split(' ');
  return (
    <Link to="/" className="brand" style={light ? { color: '#fff' } : undefined}>
      <span className="brand-mark"><Store size={18} /></span>
      <span style={light ? { color: '#fff' } : undefined}>{name}<small>{rest.join(' ') || 'Profissionais locais'}</small></span>
    </Link>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const isStaff = ['admin', 'master', 'regional'].includes(user.role);
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="nav-user" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Avatar src={user.avatar_url} name={user.name} size={30} />
        <span className="hide-sm truncate" style={{ maxWidth: 120 }}>{user.name.split(' ')[0]}</span>
      </button>
      {open && (
        <div className="nav-menu" onClick={() => setOpen(false)}>
          {user.role === 'professional' && <Link to="/painel"><LayoutDashboard size={16} /> Painel do profissional</Link>}
          {isStaff && <Link to="/admin"><ShieldCheck size={16} /> Administração</Link>}
          <Link to="/conta"><User size={16} /> Minha conta</Link>
          <Link to="/conta/favoritos"><Heart size={16} /> Favoritos</Link>
          <button onClick={async () => { await logout(); navigate('/'); }}><LogOut size={16} /> Sair</button>
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const { user } = useAuth();
  const meta = useMeta();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  return (
    <>
      {meta?.announcement && <div className="announce">{meta.announcement}</div>}
      <header className="nav">
        <div className="container nav-inner">
          <Brand />
          <nav className="nav-links">
            <NavLink to="/buscar" className="nav-link">Encontrar profissionais</NavLink>
            <NavLink to="/para-profissionais" className="nav-link">Para profissionais</NavLink>
            <NavLink to="/planos" className="nav-link">Planos</NavLink>
          </nav>
          <div className="nav-actions">
            {user ? (
              <>
                {user.role !== 'client' && <Link to={homeFor(user)} className="btn btn-outline btn-sm hide-sm">{user.role === 'professional' ? 'Meu painel' : user.role === 'regional' ? 'Gestão' : 'Admin'}</Link>}
                <UserMenu />
              </>
            ) : (
              <>
                <Link to="/entrar" className="btn btn-ghost btn-sm hide-sm">Entrar</Link>
                <Link to="/cadastro?tipo=profissional" className="btn btn-primary btn-sm hide-sm">Anuncie grátis</Link>
              </>
            )}
            <button className="icon-btn nav-burger" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
      </header>
      <div className={`mobile-menu ${open ? 'open' : ''}`}>
        <Link to="/buscar">Encontrar profissionais</Link>
        <Link to="/para-profissionais">Para profissionais</Link>
        <Link to="/planos">Planos</Link>
        {!user && <Link to="/entrar">Entrar</Link>}
        {!user && <Link to="/cadastro?tipo=profissional" className="btn btn-primary">Anuncie grátis</Link>}
        {user && <Link to={homeFor(user)} className="btn btn-primary">Minha área</Link>}
      </div>
    </>
  );
}

export function Footer() {
  const meta = useMeta();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Brand light />
            <p className="small mt-2" style={{ maxWidth: 320, color: '#94a3b8' }}>
              O jeito mais fácil de encontrar profissionais de confiança em {meta?.region?.name || 'sua cidade'} — e a plataforma completa para quem presta serviços crescer.
            </p>
          </div>
          <div>
            <h4>Clientes</h4>
            <Link to="/buscar">Buscar profissionais</Link>
            <Link to="/cadastro">Criar conta</Link>
            <Link to="/conta/favoritos">Favoritos</Link>
          </div>
          <div>
            <h4>Profissionais</h4>
            <Link to="/para-profissionais">Como funciona</Link>
            <Link to="/planos">Planos e preços</Link>
            <Link to="/cadastro?tipo=profissional">Anunciar grátis</Link>
          </div>
          <div>
            <h4>Institucional</h4>
            <Link to="/termos">Termos de uso</Link>
            <Link to="/privacidade">Privacidade (LGPD)</Link>
            {meta?.supportWhatsapp && <a href={whatsappLink(meta.supportWhatsapp, 'Olá! Preciso de ajuda.')} target="_blank" rel="noreferrer">Suporte</a>}
          </div>
        </div>
        <RegionLinks />
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {meta?.appName || 'Vitrine'}. Todos os direitos reservados.</span>
          <span>Feito para fortalecer o comércio local.</span>
        </div>
      </div>
    </footer>
  );
}

function CookieBanner() {
  const [show, setShow] = useState(() => !localStorage.getItem('cookie_consent'));
  if (!show) return null;
  const accept = (v) => { localStorage.setItem('cookie_consent', v); setShow(false); };
  return (
    <div className="cookie-banner" role="dialog" aria-label="Cookies">
      <p className="grow">Usamos apenas cookies essenciais para login e segurança. Saiba mais na <Link to="/privacidade" className="text-primary bold">Política de Privacidade</Link>.</p>
      <button className="btn btn-primary btn-sm" onClick={() => accept('all')}>Entendi</button>
    </div>
  );
}

// Em regiões "em breve" só estas páginas funcionam; o resto mostra a lista de espera.
const SOON_ALLOWED = ['/entrar', '/esqueci-senha', '/redefinir-senha', '/termos', '/privacidade', '/pagar/'];

export default function PublicLayout() {
  const meta = useMeta();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const soon = meta?.region?.status === 'soon' && !SOON_ALLOWED.some((p) => loc.pathname.startsWith(p));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <RegionBanner />
      <Navbar />
      <main style={{ flex: 1 }}>{!meta ? <div className="page-loading"><div className="spinner" /></div> : soon ? <ComingSoon /> : <Outlet />}</main>
      <Footer />
      <CookieBanner />
      {meta?.supportWhatsapp && !loc.pathname.startsWith('/p/') && (
        <a className="floating-wa" href={whatsappLink(meta.supportWhatsapp, 'Olá! Vim pelo site e preciso de ajuda.')} target="_blank" rel="noreferrer" aria-label="Suporte via WhatsApp">
          <MessageCircle size={26} />
        </a>
      )}
    </div>
  );
}
