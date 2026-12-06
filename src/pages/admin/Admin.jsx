import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, TrendingUp, Users, Store, Clock, Inbox, Eye, MessageCircle, CheckCircle2, XCircle, BadgeCheck, Gift, ExternalLink, Search, Plus, Pencil, Flag, Trash2, RotateCcw, FlaskConical, Save } from 'lucide-react';
import { api, qs } from '../../lib/api';
import { useAuth, useMeta } from '../../lib/auth';
import { money, date, dateTime, phone } from '../../lib/format';
import { BarChart, CATEGORY_ICONS, DynIcon, Empty, Field, Modal, Spinner, StatTile, Stars, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import { FEATURE_LABELS } from '../public/ForPros';
import '../pro/panel.css';

const PROF_STATUS = { pending: ['Aguardando análise', 'badge-warning'], active: ['Ativo', 'badge-success'], suspended: ['Suspenso', 'badge-danger'], rejected: ['Reprovado', 'badge-danger'] };
const ROLE = { client: 'Cliente', professional: 'Profissional', admin: 'Admin', master: 'Master' };
const SUB = { trialing: ['Teste', 'badge-info'], active: ['Ativa', 'badge-success'], past_due: ['Inadimplente', 'badge-danger'], canceled: ['Cancelada', ''], expired: ['Expirada', ''] };

function SearchBox({ value, onChange, placeholder }) {
  return <div className="row" style={{ maxWidth: 340, flex: 1 }}><Search size={18} className="muted" /><input className="input" placeholder={placeholder} defaultValue={value} onChange={(e) => { clearTimeout(window.__as); const v = e.target.value; window.__as = setTimeout(() => onChange(v), 300); }} /></div>;
}

// ======================= Dashboard =======================
export function AdminDashboard() {
  const { data: m, loading } = useFetch(() => api.get('/admin/metrics'), []);
  if (loading) return <Spinner />;
  return (
    <>
      <PageHead title="Dashboard do negócio" subtitle="Receita recorrente, crescimento e saúde do marketplace" />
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
        <StatTile icon={Users} label="Clientes cadastrados" value={m.users.clients} />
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
  const { data, loading, reload } = useFetch(() => api.get('/admin/professionals' + qs({ status, q: search })), [status, search]);
  const [reject, setReject] = useState(null);
  const [grant, setGrant] = useState(null);

  const patch = async (id, body, msg) => {
    try { await api.patch(`/admin/professionals/${id}`, body); toast(msg); reload(); } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <>
      <PageHead title="Profissionais" subtitle="Aprovação, verificação e gestão das vitrines" />
      <div className="card">
        <div className="card-header">
          <div className="row wrap" style={{ gap: 6 }}>
            {[['', 'Todos'], ['pending', 'Pendentes'], ['active', 'Ativos'], ['rejected', 'Reprovados'], ['suspended', 'Suspensos']].map(([v, l]) => (
              <button key={v} className={`chip ${status === v ? 'active' : ''}`} onClick={() => setStatus(v)}>{l}</button>
            ))}
          </div>
          <SearchBox value={search} onChange={setSearch} placeholder="Nome ou e-mail" />
        </div>
        {loading ? <Spinner /> : !data.length ? <Empty icon={Store} title="Nenhum profissional encontrado" /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Profissional</th><th>Categoria / bairro</th><th>Plano</th><th>Pedidos</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="row" style={{ gap: 6 }}><strong>{p.display_name}</strong>{p.verified ? <BadgeCheck size={15} className="text-primary" /> : null}</div>
                  <div className="xs muted">{p.email} · {phone(p.whatsapp)}</div>
                  <div className="xs muted">desde {date(p.created_at)}</div>
                </td>
                <td className="small">{p.category}<div className="xs muted">{p.neighborhood}</div></td>
                <td>{p.plan ? <span className="badge badge-info">{p.plan}</span> : <span className="badge">Grátis</span>}</td>
                <td>{p.leads}</td>
                <td><span className={`badge ${PROF_STATUS[p.status][1]}`}>{PROF_STATUS[p.status][0]}</span>{p.rejection_reason && p.status === 'rejected' && <div className="xs muted" style={{ maxWidth: 180 }}>{p.rejection_reason}</div>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <a className="icon-btn" href={`/p/${p.slug}`} target="_blank" rel="noreferrer" title="Ver vitrine"><ExternalLink size={16} /></a>
                  {p.status !== 'active' && <button className="icon-btn" title="Aprovar / reativar" onClick={() => patch(p.id, { status: 'active' }, 'Vitrine aprovada')}><CheckCircle2 size={16} color="#16a34a" /></button>}
                  {p.status === 'pending' && <button className="icon-btn danger" title="Reprovar" onClick={() => setReject(p)}><XCircle size={16} /></button>}
                  {p.status === 'active' && <button className="icon-btn danger" title="Suspender" onClick={() => patch(p.id, { status: 'suspended' }, 'Vitrine suspensa')}><XCircle size={16} /></button>}
                  <button className="icon-btn" title={p.verified ? 'Remover selo' : 'Conceder selo verificado'} onClick={() => patch(p.id, { verified: !p.verified }, p.verified ? 'Selo removido' : 'Selo concedido')}><BadgeCheck size={16} color={p.verified ? '#2557e8' : undefined} /></button>
                  <button className="icon-btn" title="Conceder plano cortesia" onClick={() => setGrant(p)}><Gift size={16} /></button>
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
  const { data, loading, reload } = useFetch(() => api.get('/admin/users' + qs({ role, q: search })), [role, search]);
  const patch = async (u, body, msg) => { try { await api.patch(`/admin/users/${u.id}`, body); toast(msg); reload(); } catch (err) { toast(err.message, 'error'); } };
  return (
    <>
      <PageHead title="Usuários" subtitle={me.role === 'master' ? 'Como master, você pode promover administradores.' : 'Gerencie acessos à plataforma'} />
      <div className="card">
        <div className="card-header">
          <div className="row wrap" style={{ gap: 6 }}>{[['', 'Todos'], ['client', 'Clientes'], ['professional', 'Profissionais'], ['admin', 'Admins'], ['master', 'Master']].map(([v, l]) => <button key={v} className={`chip ${role === v ? 'active' : ''}`} onClick={() => setRole(v)}>{l}</button>)}</div>
          <SearchBox value={search} onChange={setSearch} placeholder="Nome ou e-mail" />
        </div>
        {loading ? <Spinner /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Usuário</th><th>Papel</th><th>Cadastro</th><th>Último acesso</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>{data.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong><div className="xs muted">{u.email}</div></td>
                <td>
                  {me.role === 'master' && u.id !== me.id ? (
                    <select className="select" style={{ height: 34, width: 'auto' }} value={u.role} onChange={(e) => patch(u, { role: e.target.value }, 'Papel atualizado')}>
                      {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  ) : <span className="badge">{ROLE[u.role]}</span>}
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
    </>
  );
}

// ======================= Moderação =======================
export function AdminReviews() {
  const toast = useToast();
  const [status, setStatus] = useState('reported');
  const { data, loading, reload } = useFetch(() => api.get('/admin/reviews' + qs({ status })), [status]);
  const act = async (r, s) => { await api.patch(`/admin/reviews/${r.id}`, { status: s }); toast(s === 'removed' ? 'Avaliação removida' : 'Avaliação mantida'); reload(); };
  return (
    <>
      <PageHead title="Moderação de avaliações" subtitle="Analise denúncias de profissionais e mantenha o marketplace confiável" />
      <div className="card">
        <div className="card-header"><div className="row wrap" style={{ gap: 6 }}>{[['reported', 'Denunciadas'], ['published', 'Publicadas'], ['removed', 'Removidas'], ['', 'Todas']].map(([v, l]) => <button key={v} className={`chip ${status === v ? 'active' : ''}`} onClick={() => setStatus(v)}>{l}</button>)}</div></div>
        <div className="card-body">
          {loading ? <Spinner /> : !data.length ? <Empty icon={Flag} title="Nada para moderar">Nenhuma avaliação nesta situação.</Empty> : data.map((r) => (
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
  const meta = useMeta();
  const { user } = useAuth();
  const { data, loading, reload } = useFetch(() => api.get('/admin/categories'), []);
  const [edit, setEdit] = useState(null);
  const [nb, setNb] = useState('');
  const [city, setCity] = useState({ name: '', state: 'SP' });
  if (loading) return <Spinner />;

  const saveCat = async () => {
    const body = { name: edit.name, icon: edit.icon || 'briefcase', active: edit.active, sort: Number(edit.sort) || 0 };
    try { edit.id ? await api.put(`/admin/categories/${edit.id}`, body) : await api.post('/admin/categories', body); toast('Categoria salva'); setEdit(null); reload(); } catch (err) { toast(err.message, 'error'); }
  };
  const addNb = async (e) => {
    e.preventDefault();
    try { await api.post('/admin/neighborhoods', { city_id: meta.cities[0].id, name: nb }); toast('Bairro adicionado. Recarregue a página para ver na lista pública.'); setNb(''); } catch (err) { toast(err.message, 'error'); }
  };
  const addCity = async (e) => {
    e.preventDefault();
    try { await api.post('/admin/cities', city); toast('Cidade adicionada'); setCity({ name: '', state: 'SP' }); } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <>
      <PageHead title="Categorias e localidades" subtitle="Organize o catálogo do marketplace">
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', icon: 'briefcase', active: true, sort: data.length })}><Plus size={16} /> Nova categoria</button>
      </PageHead>
      <div className="grid-2">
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
        <div className="stack-lg">
          <form className="card card-pad stack" onSubmit={addNb}>
            <span className="card-title">Bairros ({meta?.neighborhoods?.length})</span>
            <div className="row wrap" style={{ gap: 6 }}>{meta?.neighborhoods?.map((n) => <span key={n.id} className="badge">{n.name}</span>)}</div>
            <div className="row"><input className="input" placeholder="Novo bairro" value={nb} onChange={(e) => setNb(e.target.value)} required /><button className="btn btn-primary">Adicionar</button></div>
          </form>
          {user.role === 'master' && (
            <form className="card card-pad stack" onSubmit={addCity}>
              <span className="card-title">Expandir para nova cidade</span>
              <p className="small muted">Cidades atendidas: {meta?.cities?.map((c) => `${c.name}/${c.state}`).join(', ')}</p>
              <div className="row"><input className="input" placeholder="Cidade" value={city.name} onChange={(e) => setCity({ ...city, name: e.target.value })} required /><input className="input" style={{ width: 70 }} maxLength={2} value={city.state} onChange={(e) => setCity({ ...city, state: e.target.value.toUpperCase() })} /><button className="btn btn-outline">Adicionar</button></div>
            </form>
          )}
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
  if (loading) return <Spinner />;
  const save = async () => {
    const body = { ...edit, price_monthly: Number(String(edit.price_monthly).replace(',', '.')), price_yearly: Number(String(edit.price_yearly).replace(',', '.')), trial_days: Number(edit.trial_days), highlight: !!edit.highlight, active: !!edit.active };
    try { await api.put(`/admin/plans/${edit.id}`, body); toast('Plano atualizado'); setEdit(null); reload(); } catch (err) { toast(Object.values(err.fields || {})[0] || err.message, 'error'); }
  };
  const bools = FEATURE_LABELS.filter(([k]) => !['maxServices', 'maxPhotos', 'leads'].includes(k));
  return (
    <>
      <PageHead title="Planos e preços" subtitle="Alterações valem para novas assinaturas. Assinaturas vigentes mantêm o valor contratado." />
      <div className="feature-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
        {data.map((p) => (
          <div key={p.id} className="card card-pad stack">
            <div className="row-between"><h3>{p.name}</h3>{p.active ? <span className="badge badge-success">Ativo</span> : <span className="badge">Inativo</span>}</div>
            <p className="small muted">{p.tagline}</p>
            <div><strong style={{ fontSize: '1.4rem' }}>{money(p.price_monthly_cents)}</strong><span className="muted">/mês</span> · <span className="small">{money(p.price_yearly_cents)}/ano</span></div>
            <p className="small">Teste grátis: {p.trial_days} dias · {p.features.maxServices} serviços · {p.features.maxPhotos} fotos</p>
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
  const subs = useFetch(() => api.get('/admin/subscriptions'), []);
  const inv = useFetch(() => api.get('/admin/invoices'), []);
  return (
    <>
      <PageHead title="Financeiro" subtitle="Assinaturas e faturas da plataforma" />
      <div className="tabs mb-2"><button className={`tab ${tab === 'subs' ? 'active' : ''}`} onClick={() => setTab('subs')}>Assinaturas</button><button className={`tab ${tab === 'inv' ? 'active' : ''}`} onClick={() => setTab('inv')}>Faturas</button></div>
      <div className="card">
        {tab === 'subs' ? (subs.loading ? <Spinner /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Profissional</th><th>Plano</th><th>Ciclo</th><th>Valor</th><th>Status</th><th>Vence / renova</th><th>Origem</th></tr></thead>
            <tbody>{subs.data.map((s) => (
              <tr key={s.id}><td><strong>{s.display_name}</strong><div className="xs muted">{s.email}</div></td><td>{s.plan}</td><td className="small">{s.cycle === 'yearly' ? 'Anual' : 'Mensal'}</td><td className="bold">{money(s.amount_cents)}</td>
                <td><span className={`badge ${SUB[s.status]?.[1]}`}>{SUB[s.status]?.[0]}</span>{s.canceled_at && s.status !== 'canceled' && <div className="xs muted">cancelamento agendado</div>}</td>
                <td className="small muted">{date(s.status === 'trialing' ? s.trial_ends_at : s.current_period_end)}</td><td className="small muted">{s.provider}</td></tr>
            ))}</tbody>
          </table></div>
        )) : (inv.loading ? <Spinner /> : (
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
  if (loading) return <Spinner />;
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
  if (loading) return <Spinner />;
  const save = async () => { try { await api.put('/admin/settings', { require_approval: data.require_approval, announcement: data.announcement }); toast('Configurações salvas'); } catch (err) { toast(err.message, 'error'); } };
  return (
    <>
      <PageHead title="Configurações da plataforma" />
      <div className="card card-pad stack-lg" style={{ maxWidth: 720 }}>
        <label className="switch"><input type="checkbox" checked={data.require_approval} onChange={(e) => setData({ ...data, require_approval: e.target.checked })} /> Exigir aprovação manual de novas vitrines</label>
        <Field label="Aviso no topo do site" hint="Ex.: promoção de lançamento. Deixe vazio para ocultar."><input className="input" value={data.announcement} maxLength={200} onChange={(e) => setData({ ...data, announcement: e.target.value })} /></Field>
        <div className="alert alert-info"><MessageCircle size={18} /><div>Pagamentos: <strong>{data.billingMode === 'mercadopago' ? 'Mercado Pago (produção)' : 'modo simulado'}</strong>. Credenciais e e-mail são configurados por variáveis de ambiente no servidor (veja o README).</div></div>
        <div><button className="btn btn-primary" onClick={save}><Save size={16} /> Salvar</button></div>
      </div>
    </>
  );
}
