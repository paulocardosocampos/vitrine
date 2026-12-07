import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, TrendingUp, Users, Store, Clock, Inbox, Eye, MessageCircle, CheckCircle2, XCircle, BadgeCheck, Gift, ExternalLink, Search, Plus, Pencil, Flag, Trash2, RotateCcw, FlaskConical, Save, MapPin, Globe, Download, ListChecks, X } from 'lucide-react';
import { api, qs } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { money, date, dateTime, phone } from '../../lib/format';
import { BarChart, CATEGORY_ICONS, DynIcon, Empty, Field, Modal, Spinner, StatTile, Stars, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import { FEATURE_LABELS } from '../public/ForPros';
import '../pro/panel.css';

const PROF_STATUS = { pending: ['Aguardando análise', 'badge-warning'], active: ['Ativo', 'badge-success'], suspended: ['Suspenso', 'badge-danger'], rejected: ['Reprovado', 'badge-danger'] };
const ROLE = { client: 'Cliente', professional: 'Profissional', regional: 'Gestor regional', admin: 'Admin', master: 'Master' };
const REGION_STATUS = { active: ['No ar', 'badge-success'], soon: ['Em breve', 'badge-warning'], hidden: ['Oculta', ''] };

// ---------- Filtro global de região (persistido entre as telas) ----------
const REGION_KEY = 'admin_region';
function useAdminRegion() {
  const [region, setRegion] = useState(() => localStorage.getItem(REGION_KEY) || '');
  useEffect(() => {
    const sync = () => setRegion(localStorage.getItem(REGION_KEY) || '');
    window.addEventListener('admin-region', sync);
    return () => window.removeEventListener('admin-region', sync);
  }, []);
  return region;
}
const setAdminRegion = (v) => { localStorage.setItem(REGION_KEY, v); window.dispatchEvent(new Event('admin-region')); };

function RegionFilter() {
  const { user } = useAuth();
  const region = useAdminRegion();
  const { data } = useFetch(() => api.get('/admin/regions'), []);
  useEffect(() => { if (data && region && !data.some((r) => String(r.id) === region)) setAdminRegion(''); }, [data, region]);
  if (!data || data.length < 2) return null;
  return (
    <label className="row region-filter" style={{ gap: 6 }}>
      <MapPin size={16} className="muted" />
      <select className="select" style={{ height: 38, width: 'auto' }} value={region} onChange={(e) => setAdminRegion(e.target.value)} aria-label="Região">
        <option value="">{user.role === 'regional' ? 'Minhas regiões' : 'Todas as regiões'}</option>
        {data.map((r) => <option key={r.id} value={r.id}>{r.short_name}{r.status !== 'active' ? ` (${REGION_STATUS[r.status][0].toLowerCase()})` : ''}</option>)}
      </select>
    </label>
  );
}
const SUB = { trialing: ['Teste', 'badge-info'], active: ['Ativa', 'badge-success'], past_due: ['Inadimplente', 'badge-danger'], canceled: ['Cancelada', ''], expired: ['Expirada', ''] };

function SearchBox({ value, onChange, placeholder }) {
  return <div className="row" style={{ maxWidth: 340, flex: 1 }}><Search size={18} className="muted" /><input className="input" placeholder={placeholder} defaultValue={value} onChange={(e) => { clearTimeout(window.__as); const v = e.target.value; window.__as = setTimeout(() => onChange(v), 300); }} /></div>;
}

// ======================= Dashboard =======================
export function AdminDashboard() {
  const region = useAdminRegion();
  const { data: m, loading } = useFetch(() => api.get('/admin/metrics' + qs({ region })), [region]);
  if (loading || !m) return <Spinner />;
  return (
    <>
      <PageHead title="Dashboard do negócio" subtitle="Receita recorrente, crescimento e saúde do marketplace"><RegionFilter /></PageHead>
      {m.billingMode === 'simulated' && <div className="alert alert-warning mb-3"><FlaskConical size={18} /> Pagamentos em modo simulado. Os valores refletem assinaturas de demonstração.</div>}
      {m.users.pendingApproval > 0 && <div className="alert alert-info mb-3"><Clock size={18} /><span className="grow"><strong>{m.users.pendingApproval}</strong> profissional(is) aguardando aprovação.</span><Link to="/admin/profissionais?status=pending" className="btn btn-primary btn-sm">Analisar</Link></div>}
      <div className="stats-grid mb-3">
        <StatTile icon={Wallet} label="MRR (receita mensal recorrente)" value={money(m.mrrCents)} sub={`ARR ${money(m.arrCents)}`} />
        <StatTile icon={TrendingUp} label="Receita (30 dias)" value={money(m.revenue30Cents)} sub="faturas pagas" />
        <StatTile icon={Users} label="Assinantes pagantes" value={m.subscribers.paying} sub={`${m.subscribers.trialing} em teste · ${m.subscribers.pastDue} inadimplentes`} />
        <StatTile icon={RotateCcw} label="Churn (30 dias)" value={`${m.churnRate}%`} sub="cancelamentos / base" />
      </div>
      <div className="stats-grid mb-3">
        <StatTile icon={Store} label="Vitrines ativas" value={m.users.activeProfessionals} sub={`${m.users.professionals} cadastradas`} />
        <StatTile icon={Users} label="Clientes cadastrados" value={m.users.clients} sub={m.marketplace.waitlist ? `${m.marketplace.waitlist} na lista de espera` : undefined} />
        <StatTile icon={Inbox} label="Pedidos gerados (30d)" value={m.marketplace.leads30} sub="liquidez do marketplace" />
        <StatTile icon={Eye} label="Visitas em perfis (30d)" value={m.marketplace.views30.toLocaleString('pt-BR')} sub={`${m.marketplace.whatsapp30.toLocaleString('pt-BR')} cliques no WhatsApp`} />
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-header"><span className="card-title">Novos cadastros por dia</span><span className="small muted">últimos 30 dias</span></div>
          <div className="card-body" style={{ paddingTop: 32 }}><BarChart data={m.signups} label={(d) => date(d.day + 'T12:00', { day: '2-digit', month: 'short' })} value={(d) => d.clients + d.professionals} format={(v) => `${v} cadastros`} /></div>
        </div>
        <div className="card">
          <div className="card-header"><span className="card-title">Assinantes por plano</span></div>
          <div className="card-body stack">
            {!Object.keys(m.subscribers.byPlan).length ? <p className="small muted">Nenhum assinante ainda.</p> : Object.entries(m.subscribers.byPlan).map(([k, v]) => {
              const total = Object.values(m.subscribers.byPlan).reduce((a, b) => a + b, 0);
              return <div key={k}><div className="row-between small"><span>{k}</span><strong>{v}</strong></div><div className="progress mt-1"><div style={{ width: `${(v / total) * 100}%` }} /></div></div>;
            })}
          </div>
        </div>
      </div>
      {m.byRegion?.length > 1 && (
        <div className="card mt-3">
          <div className="card-header"><span className="card-title">Regiões</span><Link to="/admin/regioes" className="btn btn-outline btn-sm">Gerenciar</Link></div>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Região</th><th>Situação</th><th>Vitrines ativas</th><th>Lista de espera</th></tr></thead>
            <tbody>{m.byRegion.map((r) => (
              <tr key={r.id}><td><button className="text-primary bold" onClick={() => setAdminRegion(String(r.id))}>{r.name}</button></td>
                <td><span className={`badge ${REGION_STATUS[r.status][1]}`}>{REGION_STATUS[r.status][0]}</span></td><td>{r.professionals}</td><td>{r.waitlist}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
      )}
      <div className="card mt-3">
        <div className="card-header"><span className="card-title">Categorias com mais demanda</span></div>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Categoria</th><th>Vitrines ativas</th><th>Pedidos (total)</th><th>Pedidos por vitrine</th></tr></thead>
          <tbody>{m.topCategories.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.professionals}</td><td>{c.leads}</td><td>{c.professionals ? (c.leads / c.professionals).toFixed(1) : <span className="badge badge-warning">Sem oferta</span>}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}

// ======================= Profissionais =======================
export function AdminProfessionals() {
  const toast = useToast();
  const [status, setStatus] = useState(new URLSearchParams(location.search).get('status') || '');
  const [search, setSearch] = useState('');
  const region = useAdminRegion();
  const { user } = useAuth();
  const { data, loading, reload } = useFetch(() => api.get('/admin/professionals' + qs({ status, q: search, region })), [status, search, region]);
  const [reject, setReject] = useState(null);
  const [grant, setGrant] = useState(null);

  const patch = async (id, body, msg) => {
    try { await api.patch(`/admin/professionals/${id}`, body); toast(msg); reload(); } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <>
      <PageHead title="Profissionais" subtitle="Aprovação, verificação e gestão das vitrines"><RegionFilter /></PageHead>
      <div className="card">
        <div className="card-header">
          <div className="row wrap" style={{ gap: 6 }}>
            {[['', 'Todos'], ['pending', 'Pendentes'], ['active', 'Ativos'], ['rejected', 'Reprovados'], ['suspended', 'Suspensos']].map(([v, l]) => (
              <button key={v} className={`chip ${status === v ? 'active' : ''}`} onClick={() => setStatus(v)}>{l}</button>
            ))}
          </div>
          <SearchBox value={search} onChange={setSearch} placeholder="Nome ou e-mail" />
        </div>
        {loading || !data ? <Spinner /> : !data.length ? <Empty icon={Store} title="Nenhum profissional encontrado" /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Profissional</th><th>Categoria / local</th><th>Plano</th><th>Pedidos</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="row" style={{ gap: 6 }}><strong>{p.display_name}</strong>{p.verified ? <BadgeCheck size={15} className="text-primary" /> : null}</div>
                  <div className="xs muted">{p.email} · {phone(p.whatsapp)}</div>
                  <div className="xs muted">desde {date(p.created_at)}</div>
                </td>
                <td className="small">{p.category}<div className="xs muted">{[p.neighborhood, p.city].filter(Boolean).join(', ')}{p.region && ` · ${p.region}`}</div></td>
                <td>{p.plan ? <span className="badge badge-info">{p.plan}</span> : <span className="badge">Grátis</span>}</td>
                <td>{p.leads}</td>
                <td><span className={`badge ${PROF_STATUS[p.status][1]}`}>{PROF_STATUS[p.status][0]}</span>{p.rejection_reason && p.status === 'rejected' && <div className="xs muted" style={{ maxWidth: 180 }}>{p.rejection_reason}</div>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <a className="icon-btn" href={`/p/${p.slug}`} target="_blank" rel="noreferrer" title="Ver vitrine"><ExternalLink size={16} /></a>
                  {p.status !== 'active' && <button className="icon-btn" title="Aprovar / reativar" onClick={() => patch(p.id, { status: 'active' }, 'Vitrine aprovada')}><CheckCircle2 size={16} color="#16a34a" /></button>}
                  {p.status === 'pending' && <button className="icon-btn danger" title="Reprovar" onClick={() => setReject(p)}><XCircle size={16} /></button>}
                  {p.status === 'active' && <button className="icon-btn danger" title="Suspender" onClick={() => patch(p.id, { status: 'suspended' }, 'Vitrine suspensa')}><XCircle size={16} /></button>}
                  <button className="icon-btn" title={p.verified ? 'Remover selo' : 'Conceder selo verificado'} onClick={() => patch(p.id, { verified: !p.verified }, p.verified ? 'Selo removido' : 'Selo concedido')}><BadgeCheck size={16} color={p.verified ? '#2557e8' : undefined} /></button>
                  {user.role !== 'regional' && <button className="icon-btn" title="Conceder plano cortesia" onClick={() => setGrant(p)}><Gift size={16} /></button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {reject && <RejectModal p={reject} onClose={() => setReject(null)} onDone={(reason) => { patch(reject.id, { status: 'rejected', rejection_reason: reason }, 'Profissional notificado'); setReject(null); }} />}
      {grant && <GrantModal p={grant} onClose={() => setGrant(null)} onDone={() => { setGrant(null); reload(); }} />}
    </>
  );
}

function RejectModal({ p, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const presets = ['Foto de perfil inadequada', 'Descrição incompleta ou genérica', 'Dados de contato inválidos', 'Serviço não permitido na plataforma'];
  return (
    <Modal title={`Reprovar ${p.display_name}`} onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-danger" disabled={!reason.trim()} onClick={() => onDone(reason)}>Reprovar e notificar</button></>}>
      <div className="stack">
        <p className="small muted">O profissional verá o motivo no painel e por e-mail, e poderá corrigir para nova análise.</p>
        <div className="row wrap" style={{ gap: 6 }}>{presets.map((t) => <button key={t} className="chip" onClick={() => setReason(t)}>{t}</button>)}</div>
        <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explique o que precisa ser ajustado" />
      </div>
    </Modal>
  );
}

function GrantModal({ p, onClose, onDone }) {
  const toast = useToast();
  const [plan, setPlan] = useState('pro');
  const [months, setMonths] = useState(3);
  const save = async () => {
    try { await api.post(`/admin/professionals/${p.id}/grant-plan`, { plan, months }); toast('Plano cortesia concedido'); onDone(); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Modal title={`Plano cortesia para ${p.display_name}`} onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}>Conceder</button></>}>
      <div className="form-grid">
        <Field label="Plano"><select className="select" value={plan} onChange={(e) => setPlan(e.target.value)}><option value="pro">Profissional</option><option value="premium">Premium</option></select></Field>
        <Field label="Duração (meses)"><input className="input" type="number" min="1" max="24" value={months} onChange={(e) => setMonths(Number(e.target.value))} /></Field>
        <p className="small muted span-2">Útil para parcerias, embaixadores e primeiros clientes. Fica registrado na auditoria.</p>
      </div>
    </Modal>
  );
}

// ======================= Usuários =======================
export function AdminUsers() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [regional, setRegional] = useState(null);
  const region = useAdminRegion();
  const { data, loading, reload } = useFetch(() => api.get('/admin/users' + qs({ role, q: search, region })), [role, search, region]);
  const patch = async (u, body, msg) => { try { await api.patch(`/admin/users/${u.id}`, body); toast(msg); reload(); return true; } catch (err) { toast(Object.values(err.fields || {})[0] || err.message, 'error'); return false; } };
  const changeRole = (u, r) => (r === 'regional' ? setRegional({ user: u, regions: [] }) : patch(u, { role: r }, 'Papel atualizado'));
  return (
    <>
      <PageHead title="Usuários" subtitle={me.role === 'master' ? 'Como master, você pode promover administradores e gestores regionais.' : 'Gerencie acessos à plataforma'}><RegionFilter /></PageHead>
      <div className="card">
        <div className="card-header">
          <div className="row wrap" style={{ gap: 6 }}>{[['', 'Todos'], ['client', 'Clientes'], ['professional', 'Profissionais'], ['regional', 'Gestores'], ['admin', 'Admins'], ['master', 'Master']].map(([v, l]) => <button key={v} className={`chip ${role === v ? 'active' : ''}`} onClick={() => setRole(v)}>{l}</button>)}</div>
          <SearchBox value={search} onChange={setSearch} placeholder="Nome ou e-mail" />
        </div>
        {loading || !data ? <Spinner /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Usuário</th><th>Papel</th><th>Cadastro</th><th>Último acesso</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>{data.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong><div className="xs muted">{u.email}{u.region && ` · ${u.region}`}</div></td>
                <td>
                  {me.role === 'master' && u.id !== me.id ? (
                    <select className="select" style={{ height: 34, width: 'auto' }} value={u.role} onChange={(e) => changeRole(u, e.target.value)}>
                      {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  ) : <span className="badge">{ROLE[u.role]}</span>}
                  {u.role === 'regional' && (
                    <div className="xs muted mt-1">{u.managed_regions || 'sem região'}{me.role === 'master' && <> · <button className="text-primary" onClick={() => setRegional({ user: u, regions: [] })}>alterar</button></>}</div>
                  )}
                </td>
                <td className="small muted">{date(u.created_at)}</td>
                <td className="small muted">{u.last_login_at ? dateTime(u.last_login_at) : '—'}</td>
                <td>{u.status === 'active' ? <span className="badge badge-success">Ativo</span> : <span className="badge badge-danger">Suspenso</span>}</td>
                <td>{u.id !== me.id && u.role !== 'master' && (u.status === 'active'
                  ? <button className="btn btn-outline btn-sm" onClick={() => patch(u, { status: 'suspended' }, 'Usuário suspenso')}>Suspender</button>
                  : <button className="btn btn-outline btn-sm" onClick={() => patch(u, { status: 'active' }, 'Usuário reativado')}>Reativar</button>)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {regional && <RegionalModal u={regional.user} onClose={() => setRegional(null)} onSave={async (regions) => { if (await patch(regional.user, { role: 'regional', regions }, 'Gestor regional definido')) setRegional(null); }} />}
    </>
  );
}

function RegionalModal({ u, onClose, onSave }) {
  const { data } = useFetch(() => api.get('/admin/regions'), []);
  const [sel, setSel] = useState([]);
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <Modal title={`Gestor regional: ${u.name}`} onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" disabled={!sel.length} onClick={() => onSave(sel)}>Salvar</button></>}>
      <div className="stack">
        <p className="small muted">O gestor regional aprova vitrines, modera avaliações, cadastra bairros e acompanha as métricas apenas das regiões escolhidas. Não vê financeiro nem usuários.</p>
        {!data ? <Spinner /> : <div className="city-checks">{data.map((r) => (
          <label key={r.id} className={`checkbox city-check ${sel.includes(r.id) ? 'on' : ''}`}><input type="checkbox" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} /> <span>{r.short_name}</span></label>
        ))}</div>}
      </div>
    </Modal>
  );
}

// ======================= Moderação =======================
export function AdminReviews() {
  const toast = useToast();
  const [status, setStatus] = useState('reported');
  const region = useAdminRegion();
  const { data, loading, reload } = useFetch(() => api.get('/admin/reviews' + qs({ status, region })), [status, region]);
  const act = async (r, s) => { await api.patch(`/admin/reviews/${r.id}`, { status: s }); toast(s === 'removed' ? 'Avaliação removida' : 'Avaliação mantida'); reload(); };
  return (
    <>
      <PageHead title="Moderação de avaliações" subtitle="Analise denúncias de profissionais e mantenha o marketplace confiável"><RegionFilter /></PageHead>
      <div className="card">
        <div className="card-header"><div className="row wrap" style={{ gap: 6 }}>{[['reported', 'Denunciadas'], ['published', 'Publicadas'], ['removed', 'Removidas'], ['', 'Todas']].map(([v, l]) => <button key={v} className={`chip ${status === v ? 'active' : ''}`} onClick={() => setStatus(v)}>{l}</button>)}</div></div>
        <div className="card-body">
          {loading || !data ? <Spinner /> : !data.length ? <Empty icon={Flag} title="Nada para moderar">Nenhuma avaliação nesta situação.</Empty> : data.map((r) => (
            <div key={r.id} className="list-row" style={{ alignItems: 'flex-start' }}>
              <div className="grow">
                <div className="row wrap"><strong>{r.author_name}</strong><Stars value={r.rating} size={13} /><span className="xs muted">para <Link to={`/p/${r.slug}`} className="text-primary">{r.display_name}</Link> · {date(r.created_at)}</span></div>
                <p className="mt-1">{r.comment}</p>
                {r.report_reason && <div className="alert alert-warning mt-1 small"><Flag size={14} /> Motivo da denúncia: {r.report_reason}</div>}
              </div>
              <div className="row">
                {r.status !== 'published' && <button className="btn btn-outline btn-sm" onClick={() => act(r, 'published')}>Manter publicada</button>}
                {r.status !== 'removed' && <button className="btn btn-danger btn-sm" onClick={() => act(r, 'removed')}><Trash2 size={14} /> Remover</button>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ======================= Catálogo =======================
export function AdminCatalog() {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => api.get('/admin/categories'), []);
  const [edit, setEdit] = useState(null);
  if (loading || !data) return <Spinner />;

  const saveCat = async () => {
    const body = { name: edit.name, icon: edit.icon || 'briefcase', active: edit.active, sort: Number(edit.sort) || 0 };
    try { edit.id ? await api.put(`/admin/categories/${edit.id}`, body) : await api.post('/admin/categories', body); toast('Categoria salva'); setEdit(null); reload(); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <>
      <PageHead title="Categorias" subtitle="Categorias valem para todas as regiões. Cidades e bairros ficam em Regiões.">
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', icon: 'briefcase', active: true, sort: data.length })}><Plus size={16} /> Nova categoria</button>
      </PageHead>
      <div style={{ maxWidth: 820 }}>
        <div className="card">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Categoria</th><th>Profissionais</th><th>Status</th><th /></tr></thead>
            <tbody>{data.map((c) => (
              <tr key={c.id}>
                <td><div className="row"><span className="cat-icon" style={{ width: 32, height: 32, marginBottom: 0, borderRadius: 8, background: 'var(--brand-50)', color: 'var(--brand-600)', display: 'grid', placeItems: 'center' }}><DynIcon name={c.icon} size={16} /></span>{c.name}</div></td>
                <td>{c.total}</td>
                <td>{c.active ? <span className="badge badge-success">Ativa</span> : <span className="badge">Inativa</span>}</td>
                <td><button className="icon-btn" onClick={() => setEdit({ ...c, active: !!c.active })}><Pencil size={16} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      </div>
      {edit && (
        <Modal title={edit.id ? 'Editar categoria' : 'Nova categoria'} onClose={() => setEdit(null)} footer={<><button className="btn btn-outline" onClick={() => setEdit(null)}>Cancelar</button><button className="btn btn-primary" onClick={saveCat}>Salvar</button></>}>
          <div className="form-grid">
            <Field label="Nome" className="span-2"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Ordem"><input className="input" type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: e.target.value })} /></Field>
            <div className="field"><label>Status</label><label className="switch" style={{ height: 44 }}><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Ativa</label></div>
            <Field label="Ícone" className="span-2">
              <div className="row wrap" style={{ gap: 6 }}>{Object.keys(CATEGORY_ICONS).map((k) => (
                <button key={k} type="button" className={`icon-btn ${edit.icon === k ? 'chip active' : ''}`} style={{ border: '1px solid var(--line)' }} onClick={() => setEdit({ ...edit, icon: k })} title={k}><DynIcon name={k} size={18} /></button>
              ))}</div>
            </Field>
          </div>
        </Modal>
      )}
    </>
  );
}

// ======================= Planos (master) =======================
export function AdminPlans() {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => api.get('/admin/plans'), []);
  const [edit, setEdit] = useState(null);
  if (loading || !data) return <Spinner />;
  const save = async () => {
    const body = { ...edit, price_monthly: Number(String(edit.price_monthly).replace(',', '.')), price_yearly: Number(String(edit.price_yearly).replace(',', '.')), trial_days: Number(edit.trial_days), highlight: !!edit.highlight, active: !!edit.active };
    try { await api.put(`/admin/plans/${edit.id}`, body); toast('Plano atualizado'); setEdit(null); reload(); } catch (err) { toast(Object.values(err.fields || {})[0] || err.message, 'error'); }
  };
  const bools = FEATURE_LABELS.filter(([k]) => !['maxServices', 'maxPhotos', 'maxServiceCities', 'leads'].includes(k));
  return (
    <>
      <PageHead title="Planos e preços" subtitle="Alterações valem para novas assinaturas. Assinaturas vigentes mantêm o valor contratado." />
      <div className="feature-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
        {data.map((p) => (
          <div key={p.id} className="card card-pad stack">
            <div className="row-between"><h3>{p.name}</h3>{p.active ? <span className="badge badge-success">Ativo</span> : <span className="badge">Inativo</span>}</div>
            <p className="small muted">{p.tagline}</p>
            <div><strong style={{ fontSize: '1.4rem' }}>{money(p.price_monthly_cents)}</strong><span className="muted">/mês</span> · <span className="small">{money(p.price_yearly_cents)}/ano</span></div>
            <p className="small">Teste grátis: {p.trial_days} dias · {p.features.maxServices} serviços · {p.features.maxPhotos} fotos · {(p.features.maxServiceCities || 1) >= 99 ? 'região inteira' : `${p.features.maxServiceCities || 1} cidade(s)`}</p>
            <div className="row wrap" style={{ gap: 4 }}>{bools.filter(([k]) => p.features[k]).map(([k, l]) => <span key={k} className="badge badge-info">{l()}</span>)}</div>
            <button className="btn btn-outline" onClick={() => setEdit({ ...p, price_monthly: p.price_monthly_cents / 100, price_yearly: p.price_yearly_cents / 100, features: { ...p.features } })}><Pencil size={16} /> Editar</button>
          </div>
        ))}
      </div>
      {edit && (
        <Modal title={`Editar plano ${edit.name}`} size="lg" onClose={() => setEdit(null)} footer={<><button className="btn btn-outline" onClick={() => setEdit(null)}>Cancelar</button><button className="btn btn-primary" onClick={save}><Save size={16} /> Salvar</button></>}>
          <div className="form-grid">
            <Field label="Nome"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Chamada"><input className="input" value={edit.tagline || ''} onChange={(e) => setEdit({ ...edit, tagline: e.target.value })} /></Field>
            <Field label="Preço mensal (R$)"><input className="input" value={edit.price_monthly} onChange={(e) => setEdit({ ...edit, price_monthly: e.target.value })} disabled={edit.code === 'free'} /></Field>
            <Field label="Preço anual (R$)"><input className="input" value={edit.price_yearly} onChange={(e) => setEdit({ ...edit, price_yearly: e.target.value })} disabled={edit.code === 'free'} /></Field>
            <Field label="Dias de teste grátis"><input className="input" type="number" value={edit.trial_days} onChange={(e) => setEdit({ ...edit, trial_days: e.target.value })} disabled={edit.code === 'free'} /></Field>
            <div className="field"><label>Exibição</label><div className="row" style={{ height: 44 }}>
              <label className="switch"><input type="checkbox" checked={!!edit.highlight} onChange={(e) => setEdit({ ...edit, highlight: e.target.checked })} /> Destacar</label>
              {edit.code !== 'free' && <label className="switch"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Ativo</label>}
            </div></div>
            <Field label="Máx. serviços"><input className="input" type="number" value={edit.features.maxServices} onChange={(e) => setEdit({ ...edit, features: { ...edit.features, maxServices: Number(e.target.value) } })} /></Field>
            <Field label="Máx. fotos"><input className="input" type="number" value={edit.features.maxPhotos} onChange={(e) => setEdit({ ...edit, features: { ...edit.features, maxPhotos: Number(e.target.value) } })} /></Field>
            <Field label="Cidades onde aparece" hint="1 = só a cidade-base · 99 = todas as cidades da região"><input className="input" type="number" min="1" max="99" value={edit.features.maxServiceCities || 1} onChange={(e) => setEdit({ ...edit, features: { ...edit.features, maxServiceCities: Number(e.target.value) } })} /></Field>
            <div className="span-2 stack" style={{ gap: 10 }}>
              <span className="label">Recursos incluídos</span>
              {bools.map(([k, l]) => <label key={k} className="switch"><input type="checkbox" checked={!!edit.features[k]} onChange={(e) => setEdit({ ...edit, features: { ...edit.features, [k]: e.target.checked } })} /> {l()}</label>)}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

// ======================= Financeiro =======================
export function AdminFinance() {
  const [tab, setTab] = useState('subs');
  const region = useAdminRegion();
  const subs = useFetch(() => api.get('/admin/subscriptions' + qs({ region })), [region]);
  const inv = useFetch(() => api.get('/admin/invoices' + qs({ region })), [region]);
  return (
    <>
      <PageHead title="Financeiro" subtitle="Assinaturas e faturas da plataforma"><RegionFilter /></PageHead>
      <div className="tabs mb-2"><button className={`tab ${tab === 'subs' ? 'active' : ''}`} onClick={() => setTab('subs')}>Assinaturas</button><button className={`tab ${tab === 'inv' ? 'active' : ''}`} onClick={() => setTab('inv')}>Faturas</button></div>
      <div className="card">
        {tab === 'subs' ? (subs.loading || !subs.data ? <Spinner /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Profissional</th><th>Plano</th><th>Ciclo</th><th>Valor</th><th>Status</th><th>Vence / renova</th><th>Origem</th></tr></thead>
            <tbody>{subs.data.map((s) => (
              <tr key={s.id}><td><strong>{s.display_name}</strong><div className="xs muted">{s.email}</div></td><td>{s.plan}</td><td className="small">{s.cycle === 'yearly' ? 'Anual' : 'Mensal'}</td><td className="bold">{money(s.amount_cents)}</td>
                <td><span className={`badge ${SUB[s.status]?.[1]}`}>{SUB[s.status]?.[0]}</span>{s.canceled_at && s.status !== 'canceled' && <div className="xs muted">cancelamento agendado</div>}</td>
                <td className="small muted">{date(s.status === 'trialing' ? s.trial_ends_at : s.current_period_end)}</td><td className="small muted">{s.provider}</td></tr>
            ))}</tbody>
          </table></div>
        )) : (inv.loading || !inv.data ? <Spinner /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Data</th><th>Profissional</th><th>Descrição</th><th>Forma</th><th>Valor</th><th>Status</th></tr></thead>
            <tbody>{inv.data.map((i) => (
              <tr key={i.id}><td className="small">{date(i.paid_at || i.created_at)}</td><td>{i.display_name}</td><td className="small">{i.description}</td><td className="small muted">{i.method}</td><td className="bold">{money(i.amount_cents)}</td><td>{i.status === 'paid' ? <span className="badge badge-success">Pago</span> : <span className="badge">{i.status}</span>}</td></tr>
            ))}</tbody>
          </table></div>
        ))}
      </div>
    </>
  );
}

// ======================= Auditoria =======================
export function AdminAudit() {
  const { data, loading } = useFetch(() => api.get('/admin/audit'), []);
  if (loading || !data) return <Spinner />;
  return (
    <>
      <PageHead title="Auditoria" subtitle="Registro das ações administrativas e eventos importantes" />
      <div className="card"><div className="table-wrap"><table className="table">
        <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Detalhes</th></tr></thead>
        <tbody>{data.map((a) => <tr key={a.id}><td className="small muted" style={{ whiteSpace: 'nowrap' }}>{dateTime(a.created_at)}</td><td className="small">{a.actor_name}</td><td><code className="small">{a.action}</code></td><td className="xs muted" style={{ maxWidth: 420, wordBreak: 'break-all' }}>{a.meta}</td></tr>)}</tbody>
      </table></div></div>
    </>
  );
}

// ======================= Configurações (master) =======================
export function AdminSettings() {
  const toast = useToast();
  const { data, loading, setData } = useFetch(() => api.get('/admin/settings'), []);
  const regions = useFetch(() => api.get('/admin/regions'), []);
  if (loading || !data) return <Spinner />;
  const save = async () => { try { await api.put('/admin/settings', { require_approval: data.require_approval, announcement: data.announcement, default_region: data.default_region }); toast('Configurações salvas'); } catch (err) { toast(err.message, 'error'); } };
  return (
    <>
      <PageHead title="Configurações da plataforma" />
      <div className="card card-pad stack-lg" style={{ maxWidth: 720 }}>
        <label className="switch"><input type="checkbox" checked={data.require_approval} onChange={(e) => setData({ ...data, require_approval: e.target.checked })} /> Exigir aprovação manual de novas vitrines</label>
        <Field label="Aviso no topo do site" hint="Ex.: promoção de lançamento. Deixe vazio para ocultar."><input className="input" value={data.announcement} maxLength={200} onChange={(e) => setData({ ...data, announcement: e.target.value })} /></Field>
        <Field label="Região padrão" hint="Usada quando o site é acessado por um domínio não cadastrado (ex.: IP do servidor ou domínio novo).">
          <select className="select" value={data.default_region} onChange={(e) => setData({ ...data, default_region: e.target.value })}>
            {regions.data?.map((r) => <option key={r.id} value={r.slug}>{r.short_name}</option>)}
          </select>
        </Field>
        <div className="alert alert-info"><MessageCircle size={18} /><div>Pagamentos: <strong>{data.billingMode === 'mercadopago' ? 'Mercado Pago (produção)' : 'modo simulado'}</strong>. Credenciais e e-mail são configurados por variáveis de ambiente no servidor (veja o README).</div></div>
        <div><button className="btn btn-primary" onClick={save}><Save size={16} /> Salvar</button></div>
      </div>
    </>
  );
}

// ======================= Regiões, cidades e bairros =======================
const emptyRegion = { name: '', short_name: '', state: 'SP', status: 'soon', lat: '', lng: '', zoom: 11, seo_title: '', seo_description: '', domains: '' };

export function AdminRegions() {
  const { user } = useAuth();
  const isMaster = user.role === 'master';
  const { data, loading, reload } = useFetch(() => api.get('/admin/regions'), []);
  const [edit, setEdit] = useState(null);
  const [open, setOpen] = useState(null);
  if (loading || !data) return <Spinner />;
  const current = data.find((r) => r.id === open) || (data.length === 1 ? data[0] : null);
  return (
    <>
      <PageHead title="Regiões" subtitle="Cada domínio atende uma região: a cidade-sede e as cidades vizinhas com economia integrada.">
        {isMaster && <button className="btn btn-primary" onClick={() => setEdit(emptyRegion)}><Plus size={16} /> Nova região</button>}
      </PageHead>
      <div className="card">
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Região</th><th>Situação</th><th>Domínios</th><th>Cidades</th><th>Vitrines</th><th>Espera</th><th>Gestor</th><th /></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={r.id} className={current?.id === r.id ? 'row-selected' : ''}>
              <td><button className="bold text-primary" style={{ textAlign: 'left' }} onClick={() => setOpen(r.id)}>Vitrine {r.short_name}</button><div className="xs muted">{r.name}/{r.state}</div></td>
              <td><span className={`badge ${REGION_STATUS[r.status][1]}`}>{REGION_STATUS[r.status][0]}</span></td>
              <td className="xs">{r.domains.filter((d) => !d.startsWith('www.')).join(', ') || <span className="muted">—</span>}</td>
              <td>{r.cities}</td><td>{r.professionals}</td><td>{r.waitlist}</td>
              <td className="small muted">{r.managers || '—'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <a className="icon-btn" href={r.url} target="_blank" rel="noreferrer" title="Abrir site da região"><Globe size={16} /></a>
                <button className="icon-btn" title="Cidades e bairros" onClick={() => setOpen(r.id)}><MapPin size={16} /></button>
                {isMaster && <button className="icon-btn" title="Editar região" onClick={() => setEdit({ ...r, lat: r.lat ?? '', lng: r.lng ?? '', seo_title: r.seo_title || '', seo_description: r.seo_description || '', domains: r.domains.join('\n') })}><Pencil size={16} /></button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      {current && <RegionCities key={current.id} region={current} isMaster={isMaster} onChange={reload} />}
      {edit && <RegionModal region={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function RegionModal({ region, onClose, onDone }) {
  const toast = useToast();
  const [r, setR] = useState(region);
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setR({ ...r, [k]: e.target.value });
  const save = async () => {
    const body = {
      name: r.name, short_name: r.short_name, state: r.state, status: r.status, zoom: Number(r.zoom) || 11,
      lat: r.lat === '' ? null : Number(r.lat), lng: r.lng === '' ? null : Number(r.lng),
      seo_title: r.seo_title || null, seo_description: r.seo_description || null,
      domains: r.domains.split(/[\s,]+/).map((d) => d.trim().toLowerCase()).filter(Boolean),
    };
    try { r.id ? await api.put(`/admin/regions/${r.id}`, body) : await api.post('/admin/regions', body); toast('Região salva'); onDone(); }
    catch (err) { setErrors(err.fields || {}); toast(err.message, 'error'); }
  };
  return (
    <Modal title={r.id ? `Editar Vitrine ${region.short_name}` : 'Nova região'} size="lg" onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Save size={16} /> Salvar</button></>}>
      <div className="form-grid">
        <Field label="Nome da marca" hint="Aparece como “Vitrine {nome}”" error={errors.short_name}><input className="input" value={r.short_name} onChange={set('short_name')} placeholder="Campinas" /></Field>
        <Field label="Nome completo da região" error={errors.name}><input className="input" value={r.name} onChange={set('name')} placeholder="Campinas e região" /></Field>
        <Field label="UF" error={errors.state}><input className="input" maxLength={2} value={r.state} onChange={(e) => setR({ ...r, state: e.target.value.toUpperCase() })} /></Field>
        <Field label="Situação" hint="Em breve: o site mostra a lista de espera.">
          <select className="select" value={r.status} onChange={set('status')}>{Object.entries(REGION_STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        </Field>
        <Field label="Latitude do centro" error={errors.lat}><input className="input" value={r.lat} onChange={set('lat')} placeholder="-22.9056" /></Field>
        <Field label="Longitude do centro" error={errors.lng}><input className="input" value={r.lng} onChange={set('lng')} placeholder="-47.0608" /></Field>
        <Field label="Domínios (um por linha)" className="span-2" hint="O primeiro é o principal (usado em e-mails, SEO e links). Inclua também a versão com www." error={errors.domains}>
          <textarea className="textarea" rows={3} value={r.domains} onChange={set('domains')} placeholder={'vitrinecampinas.com.br\nwww.vitrinecampinas.com.br'} />
        </Field>
        <Field label="Título para o Google (opcional)" className="span-2" error={errors.seo_title}><input className="input" value={r.seo_title} onChange={set('seo_title')} maxLength={120} /></Field>
        <Field label="Descrição para o Google (opcional)" className="span-2" error={errors.seo_description}><textarea className="textarea" rows={2} value={r.seo_description} onChange={set('seo_description')} maxLength={300} /></Field>
      </div>
    </Modal>
  );
}

function RegionCities({ region, isMaster, onChange }) {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => api.get(`/admin/regions/${region.id}/cities`), [region.id]);
  const [edit, setEdit] = useState(null);
  const [nbCity, setNbCity] = useState(null);
  const save = async () => {
    const body = { region_id: region.id, name: edit.name, state: edit.state, lat: edit.lat === '' ? null : Number(edit.lat), lng: edit.lng === '' ? null : Number(edit.lng), is_hub: !!edit.is_hub, active: edit.active !== false && edit.active !== 0 };
    try { edit.id ? await api.put(`/admin/cities/${edit.id}`, body) : await api.post('/admin/cities', body); toast('Cidade salva'); setEdit(null); reload(); onChange(); }
    catch (err) { toast(Object.values(err.fields || {})[0] || err.message, 'error'); }
  };
  return (
    <div className="card mt-3">
      <div className="card-header">
        <span className="card-title">Cidades de Vitrine {region.short_name}</span>
        {isMaster && <button className="btn btn-outline btn-sm" onClick={() => setEdit({ name: '', state: region.state, lat: '', lng: '', is_hub: false, active: true })}><Plus size={14} /> Adicionar cidade</button>}
      </div>
      {loading || !data ? <Spinner /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Cidade</th><th>Coordenadas</th><th>Bairros</th><th>Vitrines (base)</th><th /></tr></thead>
          <tbody>{data.map((c) => (
            <tr key={c.id}>
              <td><strong>{c.name}</strong>/{c.state} {c.is_hub ? <span className="badge badge-info">Sede</span> : null} {!c.active && <span className="badge">Inativa</span>}</td>
              <td className="xs muted">{c.lat != null ? `${c.lat}, ${c.lng}` : <span className="badge badge-warning">sem coordenadas</span>}</td>
              <td>{c.neighborhoods}</td><td>{c.professionals}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setNbCity(c)}><ListChecks size={14} /> Bairros</button>
                {isMaster && <button className="icon-btn" title="Editar" onClick={() => setEdit({ ...c, lat: c.lat ?? '', lng: c.lng ?? '' })}><Pencil size={16} /></button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="xs muted" style={{ padding: '0 24px 18px' }}>As coordenadas ordenam o “Perto de mim” e posicionam o mapa. Profissionais escolhem uma cidade-base e, conforme o plano, outras cidades da região que atendem.</p>
      {edit && (
        <Modal title={edit.id ? `Editar ${edit.name}` : 'Nova cidade'} onClose={() => setEdit(null)} footer={<><button className="btn btn-outline" onClick={() => setEdit(null)}>Cancelar</button><button className="btn btn-primary" onClick={save}>Salvar</button></>}>
          <div className="form-grid">
            <Field label="Cidade"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="UF"><input className="input" maxLength={2} value={edit.state} onChange={(e) => setEdit({ ...edit, state: e.target.value.toUpperCase() })} /></Field>
            <Field label="Latitude"><input className="input" value={edit.lat} onChange={(e) => setEdit({ ...edit, lat: e.target.value })} /></Field>
            <Field label="Longitude"><input className="input" value={edit.lng} onChange={(e) => setEdit({ ...edit, lng: e.target.value })} /></Field>
            <div className="span-2 row wrap">
              <label className="switch"><input type="checkbox" checked={!!edit.is_hub} onChange={(e) => setEdit({ ...edit, is_hub: e.target.checked })} /> Cidade-sede</label>
              <label className="switch"><input type="checkbox" checked={edit.active !== false && edit.active !== 0} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Ativa</label>
            </div>
          </div>
        </Modal>
      )}
      {nbCity && <NeighborhoodsModal city={nbCity} onClose={() => { setNbCity(null); reload(); }} />}
    </div>
  );
}

function NeighborhoodsModal({ city, onClose }) {
  const toast = useToast();
  const { data, reload } = useFetch(() => api.get(`/admin/cities/${city.id}/neighborhoods`), [city.id]);
  const [name, setName] = useState('');
  const add = async (e) => {
    e.preventDefault();
    try { await api.post('/admin/neighborhoods', { city_id: city.id, name }); setName(''); reload(); } catch (err) { toast(Object.values(err.fields || {})[0] || err.message, 'error'); }
  };
  const del = async (n) => { try { await api.del(`/admin/neighborhoods/${n.id}`); reload(); } catch (err) { toast(err.message, 'error'); } };
  return (
    <Modal title={`Bairros de ${city.name}`} onClose={onClose} footer={<button className="btn btn-primary" onClick={onClose}>Concluir</button>}>
      <div className="stack">
        <p className="small muted">Bairros são opcionais — em cidades pequenas a cidade basta. Só é possível excluir bairros sem vitrines.</p>
        <form className="row" onSubmit={add}><input className="input" placeholder="Novo bairro" value={name} onChange={(e) => setName(e.target.value)} required /><button className="btn btn-primary">Adicionar</button></form>
        {!data ? <Spinner /> : !data.length ? <p className="small muted">Nenhum bairro cadastrado.</p> : (
          <div className="row wrap" style={{ gap: 6 }}>{data.map((n) => (
            <span key={n.id} className="badge" style={{ paddingRight: 4 }}>{n.name}{n.professionals ? ` (${n.professionals})` : ''}
              {!n.professionals && <button className="icon-btn" style={{ width: 20, height: 20 }} aria-label={`Excluir ${n.name}`} onClick={() => del(n)}><X size={12} /></button>}
            </span>
          ))}</div>
        )}
      </div>
    </Modal>
  );
}

// ======================= Lista de espera =======================
export function AdminWaitlist() {
  const region = useAdminRegion();
  const [type, setType] = useState('');
  const { data, loading } = useFetch(() => api.get('/admin/waitlist' + qs({ region, type })), [region, type]);
  const exportCsv = () => {
    const rows = [['Região', 'Tipo', 'Nome', 'E-mail', 'WhatsApp', 'Cidade', 'Categoria', 'Data'],
      ...data.map((w) => [w.region, w.type === 'professional' ? 'Profissional' : 'Cliente', w.name, w.email, w.phone || '', w.city || '', w.category || '', w.created_at.slice(0, 10)])];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'lista-de-espera.csv'; a.click();
  };
  return (
    <>
      <PageHead title="Lista de espera" subtitle="Interessados nas regiões que ainda vão abrir — sua base de lançamento"><RegionFilter /></PageHead>
      <div className="card">
        <div className="card-header">
          <div className="row wrap" style={{ gap: 6 }}>{[['', 'Todos'], ['professional', 'Profissionais'], ['client', 'Clientes']].map(([v, l]) => <button key={v} className={`chip ${type === v ? 'active' : ''}`} onClick={() => setType(v)}>{l}</button>)}</div>
          <button className="btn btn-outline btn-sm" disabled={!data?.length} onClick={exportCsv}><Download size={14} /> Exportar CSV</button>
        </div>
        {loading || !data ? <Spinner /> : !data.length ? <Empty icon={Inbox} title="Ninguém na lista ainda">Divulgue o domínio da região para captar interessados antes do lançamento.</Empty> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Nome</th><th>Tipo</th><th>Região / cidade</th><th>Categoria</th><th>Contato</th><th>Data</th></tr></thead>
            <tbody>{data.map((w) => (
              <tr key={w.id}>
                <td><strong>{w.name}</strong></td>
                <td>{w.type === 'professional' ? <span className="badge badge-info">Profissional</span> : <span className="badge">Cliente</span>}</td>
                <td className="small">{w.region}<div className="xs muted">{w.city}</div></td>
                <td className="small">{w.category || '—'}</td>
                <td className="small">{w.email}<div className="xs muted">{w.phone ? phone(w.phone.replace(/\D/g, '')) : ''}</div></td>
                <td className="small muted">{date(w.created_at)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
