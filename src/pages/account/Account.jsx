import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Heart, Star, MessageCircle, Download, Trash2, CalendarDays } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { date, dateTime, whatsappLink, LEAD_STATUS, APPT_STATUS, maskPhone } from '../../lib/format';
import { Avatar, Empty, Field, Spinner, Stars, Modal, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import ProfessionalCard from '../../components/ProfessionalCard';
import '../../components/ProfessionalCard.css';

const CLIENT_LEAD_LABEL = { new: 'Enviado', contacted: 'Em contato', quoted: 'Orçamento recebido', won: 'Contratado', lost: 'Encerrado' };

export function MyRequests() {
  const reqs = useFetch(() => api.get('/me/requests'), []);
  const appts = useFetch(() => api.get('/me/appointments'), []);
  if (reqs.loading) return <Spinner />;
  const upcoming = (appts.data || []).filter((a) => new Date(a.starts_at) > new Date() && ['scheduled', 'confirmed'].includes(a.status));
  return (
    <>
      <PageHead title="Meus pedidos" subtitle="Acompanhe seus pedidos de orçamento e agendamentos" />
      {upcoming.length > 0 && (
        <div className="card mb-3">
          <div className="card-header"><span className="card-title row"><CalendarDays size={18} /> Próximos agendamentos</span></div>
          <div className="card-body stack">
            {upcoming.map((a) => (
              <div key={a.id} className="row-between">
                <div><strong>{a.title}</strong><div className="small muted">{dateTime(a.starts_at)} · <Link to={`/p/${a.slug}`} className="text-primary">{a.display_name}</Link></div></div>
                <span className={`badge ${APPT_STATUS[a.status].badge}`}>{APPT_STATUS[a.status].label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="card">
        {!reqs.data.length ? (
          <Empty icon={ClipboardList} title="Você ainda não fez pedidos" action={<Link to="/buscar" className="btn btn-primary">Encontrar profissionais</Link>}>
            Peça orçamentos gratuitos e acompanhe tudo por aqui.
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Profissional</th><th>Serviço</th><th>Data</th><th>Status</th><th /></tr></thead>
              <tbody>
                {reqs.data.map((r) => (
                  <tr key={r.id}>
                    <td><Link to={`/p/${r.slug}`} className="row"><Avatar src={r.avatar_url} name={r.display_name} size={34} /><strong>{r.display_name}</strong></Link></td>
                    <td>{r.service || <span className="muted">—</span>}</td>
                    <td className="muted">{date(r.created_at)}</td>
                    <td><span className={`badge ${LEAD_STATUS[r.status].badge}`}>{CLIENT_LEAD_LABEL[r.status]}</span></td>
                    <td>{r.whatsapp && <a className="btn btn-outline btn-sm" href={whatsappLink(r.whatsapp, `Olá ${r.display_name}! Sobre meu pedido de orçamento feito pela Vitrine…`)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export function MyFavorites() {
  const { data, loading, setData } = useFetch(() => api.get('/me/favorites'), []);
  if (loading) return <Spinner />;
  return (
    <>
      <PageHead title="Favoritos" subtitle="Profissionais que você salvou" />
      {!data.length ? (
        <div className="card"><Empty icon={Heart} title="Nenhum favorito ainda" action={<Link to="/buscar" className="btn btn-primary">Explorar profissionais</Link>}>Toque no coração dos perfis para salvá-los aqui.</Empty></div>
      ) : (
        <div className="pgrid">{data.map((p) => <ProfessionalCard key={p.id} p={p} favorite onFavoriteChange={(on) => !on && setData((d) => d.filter((x) => x.id !== p.id))} />)}</div>
      )}
    </>
  );
}

export function MyReviews() {
  const { data, loading } = useFetch(() => api.get('/me/reviews'), []);
  if (loading) return <Spinner />;
  return (
    <>
      <PageHead title="Minhas avaliações" />
      <div className="card card-pad">
        {!data.length ? <Empty icon={Star} title="Você ainda não avaliou ninguém">Depois de contratar um serviço, avalie o profissional no perfil dele.</Empty> : data.map((r) => (
          <div key={r.id} className="review" style={{ padding: '16px 0', borderBottom: '1px solid var(--line-2)' }}>
            <div className="row-between"><Link to={`/p/${r.slug}`} className="bold text-primary">{r.display_name}</Link><Stars value={r.rating} size={14} /></div>
            <p className="mt-1">{r.comment}</p>
            {r.status === 'removed' && <span className="badge badge-danger mt-1">Removida pela moderação</span>}
            {r.reply && <p className="small muted mt-1"><strong>Resposta:</strong> {r.reply}</p>}
            <p className="xs muted mt-1">{date(r.created_at)}</p>
          </div>
        ))}
      </div>
    </>
  );
}

export function AccountSettings() {
  const { user, refresh, setSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: user.name, phone: user.phone ? maskPhone(user.phone) : '' });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwErr, setPwErr] = useState('');
  const [del, setDel] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    try { await api.patch('/auth/me', f); await refresh(); toast('Dados atualizados'); } catch (err) { toast(err.message, 'error'); }
  };
  const changePw = async (e) => {
    e.preventDefault(); setPwErr('');
    try { await api.post('/auth/change-password', pw); setPw({ current: '', next: '' }); toast('Senha alterada'); } catch (err) { setPwErr(err.fields.next || err.message); }
  };
  const remove = async () => {
    try { await api.del('/auth/me', { password: del }); setSession({ loading: false, user: null, professional: null, plan: null }); navigate('/'); toast('Conta excluída. Sentiremos sua falta!'); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <>
      <PageHead title="Dados e privacidade" subtitle="Gerencie suas informações pessoais e seus direitos (LGPD)" />
      <div className="stack-lg" style={{ maxWidth: 720 }}>
        <form className="card" onSubmit={save}>
          <div className="card-header"><span className="card-title">Dados pessoais</span></div>
          <div className="card-body form-grid">
            <Field label="Nome"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Telefone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: maskPhone(e.target.value) })} /></Field>
            <Field label="E-mail" className="span-2" hint="Para alterar o e-mail, fale com o suporte."><input className="input" value={user.email} disabled /></Field>
            <div className="span-2"><button className="btn btn-primary">Salvar</button></div>
          </div>
        </form>
        <form className="card" onSubmit={changePw}>
          <div className="card-header"><span className="card-title">Alterar senha</span></div>
          <div className="card-body form-grid">
            <Field label="Senha atual"><input className="input" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required autoComplete="current-password" /></Field>
            <Field label="Nova senha" error={pwErr}><input className="input" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required autoComplete="new-password" /></Field>
            <div className="span-2"><button className="btn btn-outline">Alterar senha</button></div>
          </div>
        </form>
        <div className="card">
          <div className="card-header"><span className="card-title">Seus dados</span></div>
          <div className="card-body stack">
            <div className="row-between"><div><strong>Exportar meus dados</strong><p className="small muted">Baixe uma cópia dos seus dados em formato JSON (portabilidade).</p></div><a className="btn btn-outline" href="/api/me/export"><Download size={16} /> Exportar</a></div>
            <div className="divider" style={{ margin: '8px 0' }} />
            <div className="row-between"><div><strong style={{ color: 'var(--danger)' }}>Excluir conta</strong><p className="small muted">Remove definitivamente sua conta e todos os dados vinculados{user.role === 'professional' ? ', incluindo vitrine, clientes, agenda e recibos' : ''}.</p></div>
              <button className="btn btn-danger" onClick={() => setDel('')}><Trash2 size={16} /> Excluir</button></div>
          </div>
        </div>
      </div>
      {del !== null && (
        <Modal title="Excluir conta definitivamente" onClose={() => setDel(null)} footer={<>
          <button className="btn btn-outline" onClick={() => setDel(null)}>Cancelar</button>
          <button className="btn btn-danger" onClick={remove} disabled={!del}>Excluir para sempre</button>
        </>}>
          <div className="stack">
            <div className="alert alert-danger">Esta ação não pode ser desfeita.{user.role === 'professional' && ' Cancele sua assinatura antes, se houver.'}</div>
            <Field label="Confirme sua senha"><input className="input" type="password" value={del} onChange={(e) => setDel(e.target.value)} /></Field>
          </div>
        </Modal>
      )}
    </>
  );
}
