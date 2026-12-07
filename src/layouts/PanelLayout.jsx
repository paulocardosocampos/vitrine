import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, UserCircle, ListChecks, Images, Inbox, CalendarDays, Users, ReceiptText, Link2, Star, CreditCard,
  Menu, LogOut, ExternalLink, Lock, ShieldCheck, Store, Tags, Layers, Wallet, MessageSquareWarning, ScrollText, Settings, Heart, ClipboardList, Sparkles, MapPinned, Hourglass,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { Avatar } from '../components/ui';
import { Brand } from './PublicLayout';
import './layout.css';

const PRO_NAV = [
  { section: 'Vitrine' },
  { to: '/painel', icon: LayoutDashboard, label: 'Visão geral', end: true },
  { to: '/painel/perfil', icon: UserCircle, label: 'Meu perfil' },
  { to: '/painel/servicos', icon: ListChecks, label: 'Serviços e preços' },
  { to: '/painel/galeria', icon: Images, label: 'Galeria de fotos' },
  { to: '/painel/avaliacoes', icon: Star, label: 'Avaliações' },
  { section: 'Gestão do negócio' },
  { to: '/painel/pedidos', icon: Inbox, label: 'Pedidos (funil)', badge: 'newLeads' },
  { to: '/painel/agenda', icon: CalendarDays, label: 'Agenda', feature: 'agenda' },
  { to: '/painel/clientes', icon: Users, label: 'Clientes (CRM)', feature: 'crm' },
  { to: '/painel/recibos', icon: ReceiptText, label: 'Recibos', feature: 'receipts' },
  { to: '/painel/cobrancas', icon: Link2, label: 'Links de pagamento', feature: 'paymentLinks' },
  { section: 'Conta' },
  { to: '/painel/assinatura', icon: CreditCard, label: 'Plano e assinatura' },
];

const ADMIN_NAV = [
  { section: 'Negócio' },
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/admin/financeiro', icon: Wallet, label: 'Financeiro', staff: true },
  { section: 'Marketplace' },
  { to: '/admin/profissionais', icon: Store, label: 'Profissionais', badge: 'pending' },
  { to: '/admin/usuarios', icon: Users, label: 'Usuários', staff: true },
  { to: '/admin/avaliacoes', icon: MessageSquareWarning, label: 'Moderação' },
  { to: '/admin/regioes', icon: MapPinned, label: 'Regiões e cidades' },
  { to: '/admin/lista-de-espera', icon: Hourglass, label: 'Lista de espera' },
  { to: '/admin/catalogo', icon: Tags, label: 'Categorias', staff: true },
  { section: 'Plataforma', staff: true },
  { to: '/admin/planos', icon: Layers, label: 'Planos', master: true },
  { to: '/admin/configuracoes', icon: Settings, label: 'Configurações', master: true },
  { to: '/admin/auditoria', icon: ScrollText, label: 'Auditoria', staff: true },
];

const CLIENT_NAV = [
  { section: 'Minha conta' },
  { to: '/conta', icon: ClipboardList, label: 'Meus pedidos', end: true },
  { to: '/conta/favoritos', icon: Heart, label: 'Favoritos' },
  { to: '/conta/avaliacoes', icon: Star, label: 'Minhas avaliações' },
  { to: '/conta/dados', icon: Settings, label: 'Dados e privacidade' },
];

export default function PanelLayout({ area }) {
  const { user, professional, plan, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  const [badges, setBadges] = useState({});
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    if (area === 'pro') api.get('/pro/overview').then((o) => setBadges({ newLeads: o.kpis.newLeads })).catch(() => {});
    if (area === 'admin') api.get('/admin/metrics').then((m) => setBadges({ pending: m.users.pendingApproval })).catch(() => {});
  }, [area, loc.pathname]);

  const nav = area === 'pro' ? PRO_NAV : area === 'admin' ? ADMIN_NAV.filter((i) => (!i.master || user.role === 'master') && (!i.staff || user.role !== 'regional')) : CLIENT_NAV;
  const title = area === 'pro' ? 'Painel do profissional' : area === 'admin' ? (user.role === 'master' ? 'Administração · Master' : user.role === 'regional' ? 'Gestão regional' : 'Administração') : 'Minha conta';

  return (
    <div className="panel">
      {open && <div className="panel-scrim" onClick={() => setOpen(false)} />}
      <aside className={`panel-sidebar ${open ? 'open' : ''}`}>
        <Brand light />
        {nav.map((i, k) => i.section ? <div key={k} className="panel-section">{i.section}</div> : (
          <NavLink key={i.to} to={i.to} end={i.end} className="panel-link">
            <i.icon size={18} /> {i.label}
            {i.feature && !plan?.features?.[i.feature] ? <Lock size={14} className="lock" /> : badges[i.badge] ? <span className="badge">{badges[i.badge]}</span> : null}
          </NavLink>
        ))}
        {area === 'pro' && plan && (
          <div className="panel-plan">
            <div className="row-between"><span className="muted">Seu plano</span><strong style={{ color: '#fff' }}>{plan.name}</strong></div>
            {plan.code === 'free'
              ? <Link to="/painel/assinatura" className="btn btn-accent btn-sm btn-block mt-1"><Sparkles size={14} /> Fazer upgrade</Link>
              : <p className="xs mt-1" style={{ color: '#94a3b8' }}>{plan.status === 'trialing' ? 'Período de teste' : plan.status === 'past_due' ? 'Pagamento pendente' : 'Assinatura ativa'}</p>}
          </div>
        )}
        {area !== 'pro' && <div style={{ marginTop: 'auto' }} />}
        <button className="panel-link" onClick={async () => { await logout(); navigate('/'); }}><LogOut size={18} /> Sair</button>
      </aside>
      <div className="panel-main">
        <header className="panel-topbar">
          <button className="icon-btn panel-burger" onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu size={20} /></button>
          <span className="bold">{title}</span>
          <div className="row" style={{ marginLeft: 'auto' }}>
            {area === 'pro' && professional && professional.status === 'active' && (
              <Link to={`/p/${professional.slug}`} target="_blank" className="btn btn-outline btn-sm"><ExternalLink size={14} /> Ver minha vitrine</Link>
            )}
            {area !== 'pro' && <Link to="/" className="btn btn-ghost btn-sm">Ir para o site</Link>}
            {['admin', 'master', 'regional'].includes(user.role) && area !== 'admin' && <Link to="/admin" className="btn btn-ghost btn-sm"><ShieldCheck size={14} /> Admin</Link>}
            <Avatar src={user.avatar_url} name={user.name} size={34} />
          </div>
        </header>
        <div className="panel-content"><Outlet /></div>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}
