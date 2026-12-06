import { Link, useSearchParams } from 'react-router-dom';
import { Eye, MessageCircle, Inbox, Wallet, Star, Users, Clock, AlertTriangle, PartyPopper, CheckCircle2, ArrowRight, Copy } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { money, dateTime, timeAgo, LEAD_STATUS, date } from '../../lib/format';
import { BarChart, Empty, Spinner, StatTile, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import './panel.css';

export default function Overview() {
  const { user, plan } = useAuth();
  const [params] = useSearchParams();
  const toast = useToast();
  const { data, loading } = useFetch(() => api.get('/pro/overview'), []);
  if (loading || !data) return <Spinner />;
  const { kpis, profile } = data;
  const conv = kpis.leads ? Math.round((kpis.won / kpis.leads) * 100) : 0;
  const profileUrl = `${window.location.origin}/p/${profile.slug}`;

  return (
    <>
      <PageHead title={`Olá, ${user.name.split(' ')[0]}!`} subtitle="Veja como está o seu negócio nos últimos 30 dias">
        {profile.status === 'active' && <button className="btn btn-outline" onClick={() => { navigator.clipboard.writeText(profileUrl); toast('Link da vitrine copiado! Divulgue no Instagram e WhatsApp.'); }}><Copy size={16} /> Copiar link da vitrine</button>}
      </PageHead>

      {params.get('bemvindo') && (
        <div className="alert alert-success mb-3"><PartyPopper size={20} /><div><strong>Sua conta foi criada!</strong> Complete o perfil abaixo para aumentar suas chances de ser contratado. Nossa equipe vai analisar sua vitrine em breve.</div></div>
      )}
      {profile.status === 'pending' && (
        <div className="alert alert-warning mb-3"><Clock size={20} /><div><strong>Vitrine em análise.</strong> Assim que aprovada, ela aparecerá nas buscas. Aproveite para completar seu perfil.</div></div>
      )}
      {profile.status === 'rejected' && (
        <div className="alert alert-danger mb-3"><AlertTriangle size={20} /><div><strong>Sua vitrine precisa de ajustes:</strong> {profile.rejection_reason}. <Link to="/painel/perfil" className="bold">Corrigir agora</Link> — ela volta para análise automaticamente.</div></div>
      )}
      {profile.status === 'suspended' && <div className="alert alert-danger mb-3"><AlertTriangle size={20} /> Sua vitrine está suspensa. Fale com o suporte.</div>}
      {plan?.status === 'past_due' && <div className="alert alert-danger mb-3"><AlertTriangle size={20} /><div>Não conseguimos confirmar o pagamento da sua assinatura. <Link to="/painel/assinatura" className="bold">Regularize</Link> para não perder os recursos.</div></div>}

      <div className="stats-grid mb-3">
        <StatTile icon={Eye} label="Visitas na vitrine" value={kpis.views.toLocaleString('pt-BR')} sub="últimos 30 dias" />
        <StatTile icon={MessageCircle} label="Cliques no WhatsApp" value={kpis.whatsapp.toLocaleString('pt-BR')} sub={kpis.views ? `${Math.round((kpis.whatsapp / kpis.views) * 100)}% das visitas` : '—'} />
        <StatTile icon={Inbox} label="Pedidos recebidos" value={kpis.leads} sub={`${conv}% fechados`} />
        <StatTile icon={Wallet} label="Faturamento no mês" value={money(kpis.revenueMonth)} sub="recibos + cobranças pagas" />
      </div>

      <div className="grid-2">
        <div className="stack-lg">
          <div className="card">
            <div className="card-header"><span className="card-title">Visitas por dia</span><span className="small muted">últimos 30 dias</span></div>
            <div className="card-body" style={{ paddingTop: 32 }}>
              <BarChart data={data.daily} label={(d) => date(d.day + 'T12:00', { day: '2-digit', month: 'short' })} value={(d) => d.views} format={(v) => `${v} visitas`} />
            </div>
          </div>
          <div className="card">
            <div className="card-header"><span className="card-title">Pedidos recentes</span><Link to="/painel/pedidos" className="btn btn-ghost btn-sm">Ver funil <ArrowRight size={14} /></Link></div>
            <div className="card-body" style={{ paddingTop: 8, paddingBottom: 8 }}>
              {!data.recentLeads.length ? <Empty icon={Inbox} title="Nenhum pedido ainda">Compartilhe o link da sua vitrine para receber os primeiros pedidos.</Empty> : data.recentLeads.map((l) => (
                <div key={l.id} className="list-row">
                  <div className="grow"><strong>{l.name}</strong><div className="xs muted">{timeAgo(l.created_at)}</div></div>
                  <span className={`badge ${LEAD_STATUS[l.status].badge}`}>{LEAD_STATUS[l.status].label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="stack-lg">
          {profile.completeness.percent < 100 && (
            <div className="card card-pad stack">
              <div className="row-between"><span className="card-title">Perfil {profile.completeness.percent}% completo</span></div>
              <div className="progress"><div style={{ width: `${profile.completeness.percent}%` }} /></div>
              <ul className="stack small" style={{ gap: 8 }}>
                {profile.completeness.tips.map((t) => <li key={t} className="row" style={{ gap: 8 }}><CheckCircle2 size={16} color="#cbd5e1" /> {t}</li>)}
              </ul>
              <Link to="/painel/perfil" className="btn btn-primary btn-sm">Completar perfil</Link>
            </div>
          )}
          <div className="card">
            <div className="card-header"><span className="card-title">Próximos atendimentos</span>{plan?.features?.agenda && <Link to="/painel/agenda" className="btn btn-ghost btn-sm">Agenda</Link>}</div>
            <div className="card-body" style={{ paddingTop: 8, paddingBottom: 8 }}>
              {!plan?.features?.agenda ? (
                <div className="stack" style={{ padding: '12px 0' }}><p className="small muted">Organize seus horários com a agenda online do plano Profissional.</p><Link to="/painel/assinatura" className="btn btn-outline btn-sm">Liberar agenda</Link></div>
              ) : !data.upcoming.length ? <p className="small muted" style={{ padding: '16px 0' }}>Nenhum atendimento agendado.</p> : data.upcoming.map((a) => (
                <div key={a.id} className="list-row"><div className="grow"><strong className="small">{a.title}</strong><div className="xs muted">{dateTime(a.starts_at)}</div></div></div>
              ))}
            </div>
          </div>
          <div className="stats-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <StatTile icon={Star} label="Nota média" value={kpis.reviews ? Number(kpis.rating).toFixed(1) : '—'} sub={`${kpis.reviews} avaliações`} />
            <StatTile icon={Users} label="Clientes" value={kpis.customers} sub="na sua base" />
          </div>
        </div>
      </div>
    </>
  );
}
