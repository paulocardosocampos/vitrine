import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CreditCard, ShieldCheck, FlaskConical, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { money, date } from '../../lib/format';
import { Spinner, useConfirm, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import { PricingCards, CycleToggle } from '../public/ForPros';
import '../public/public.css';
import './panel.css';

const SUB_STATUS = { trialing: ['Em teste grátis', 'badge-info'], active: ['Ativa', 'badge-success'], past_due: ['Pagamento pendente', 'badge-danger'], canceled: ['Cancelada', ''], expired: ['Expirada', ''] };

export default function Subscription() {
  const { refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [confirm, confirmNode] = useConfirm();
  const { data, loading, reload } = useFetch(() => api.get('/pro/subscription'), []);
  const [cycle, setCycle] = useState('monthly');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (params.get('retorno')) { toast('Recebemos seu retorno do Mercado Pago. A confirmação pode levar alguns minutos.'); refresh(); } }, [params, refresh, toast]);

  if (loading) return <Spinner />;
  const { plan, subscription: sub, usage } = data;

  const choose = async (pl) => {
    if (pl.code === 'free') {
      if (sub && !sub.canceled_at && (await confirm('Para voltar ao plano Grátis, cancele sua assinatura atual. Deseja cancelar?', { okLabel: 'Cancelar assinatura' }))) await cancel(true);
      return;
    }
    setBusy(true);
    try {
      const r = await api.post('/pro/subscription/checkout', { plan: pl.code, cycle });
      if (r.mode === 'mercadopago') window.location.href = r.checkoutUrl; else navigate(r.checkoutUrl);
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };
  const cancel = async (skipConfirm) => {
    if (!skipConfirm && !(await confirm('Tem certeza? Você mantém os recursos até o fim do período já pago e depois volta para o plano Grátis.', { okLabel: 'Cancelar assinatura' }))) return;
    try { await api.post('/pro/subscription/cancel'); toast('Assinatura cancelada'); reload(); refresh(); } catch (err) { toast(err.message, 'error'); }
  };

  const end = sub?.status === 'trialing' ? sub.trial_ends_at : sub?.current_period_end;
  const pct = (a, b) => `${Math.min(100, (a / b) * 100)}%`;

  return (
    <>
      <PageHead title="Plano e assinatura" subtitle="Escolha o plano ideal para o momento do seu negócio" />
      {data.billingMode === 'simulated' && <div className="alert alert-warning mb-3"><FlaskConical size={18} /><div><strong>Modo de demonstração:</strong> pagamentos são simulados. Configure <code>MP_ACCESS_TOKEN</code> no servidor para cobrar de verdade pelo Mercado Pago.</div></div>}

      <div className="plan-current mb-3">
        <div>
          <span className="small" style={{ color: '#a5b4fc' }}>Plano atual</span>
          <h2 style={{ fontSize: '1.7rem' }}>{plan.name}</h2>
          {sub ? (
            <p className="small" style={{ color: '#c7d2fe' }}>
              <span className={`badge ${SUB_STATUS[sub.status]?.[1]}`}>{SUB_STATUS[sub.status]?.[0]}</span>{' '}
              {sub.canceled_at ? `Cancelada — acesso até ${date(end)}` : sub.status === 'trialing' ? `Teste termina em ${date(end)}` : `${money(sub.amount_cents)}/${sub.cycle === 'yearly' ? 'ano' : 'mês'} · renova em ${date(end)}`}
            </p>
          ) : <p className="small" style={{ color: '#c7d2fe' }}>Gratuito para sempre. Faça upgrade para liberar as ferramentas de gestão.</p>}
          {sub && !sub.canceled_at && <button className="btn btn-sm mt-2" style={{ color: '#fff', border: '1px solid rgb(255 255 255 / .3)' }} onClick={() => cancel()}>Cancelar assinatura</button>}
        </div>
        <div className="usage">
          <div className="row-between small"><span>Serviços</span><span>{usage.services}/{plan.features.maxServices}</span></div>
          <div className="progress"><div style={{ width: pct(usage.services, plan.features.maxServices) }} /></div>
          <div className="row-between small mt-1"><span>Fotos</span><span>{usage.photos}/{plan.features.maxPhotos}</span></div>
          <div className="progress"><div style={{ width: pct(usage.photos, plan.features.maxPhotos) }} /></div>
        </div>
      </div>

      <div className="row-between mb-2"><h2 style={{ fontSize: '1.2rem' }}>Planos disponíveis</h2><CycleToggle cycle={cycle} setCycle={setCycle} /></div>
      <PricingCards plans={data.plans.map((p) => (data.trialUsed ? { ...p, trial_days: 0 } : p))} cycle={cycle} current={plan.code} onChoose={choose} busy={busy} />
      <p className="small muted mt-2 row"><ShieldCheck size={16} /> Pagamento recorrente seguro via Mercado Pago (cartão, PIX ou boleto). Cancele quando quiser.</p>

      <div className="card mt-4">
        <div className="card-header"><span className="card-title">Histórico de cobranças</span></div>
        {!data.invoices.length ? <p className="card-body muted small">Nenhuma cobrança ainda.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Forma</th><th>Valor</th><th>Status</th></tr></thead>
            <tbody>{data.invoices.map((i) => (
              <tr key={i.id}><td className="small">{date(i.paid_at || i.created_at)}</td><td>{i.description}</td><td className="small muted">{i.method}</td><td className="bold">{money(i.amount_cents)}</td>
                <td>{i.status === 'paid' ? <span className="badge badge-success">Pago</span> : i.status === 'failed' ? <span className="badge badge-danger">Falhou</span> : <span className="badge">{i.status}</span>}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {confirmNode}
    </>
  );
}

/** Checkout usado somente quando o Mercado Pago não está configurado (demonstração). */
export function SimulatedCheckout() {
  const { id } = useParams();
  const { refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { data: s, loading, error } = useFetch(() => api.get(`/pro/subscription/pending/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error) return <div className="card card-pad"><p>Checkout não encontrado ou já concluído. <Link to="/painel/assinatura" className="text-primary bold">Voltar</Link></p></div>;

  const pay = async (trial) => {
    setBusy(true);
    try { await api.post(`/pro/subscription/simulate/${id}`, { trial }); await refresh(); toast(trial ? 'Teste grátis iniciado! Aproveite.' : 'Pagamento aprovado! Plano ativado.'); navigate('/painel'); }
    catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <div className="card card-pad stack">
        <div className="row"><CreditCard size={22} className="text-primary" /><h2 style={{ fontSize: '1.2rem' }}>Finalizar assinatura</h2></div>
        <div className="alert alert-warning"><FlaskConical size={18} /> Ambiente de demonstração: nenhuma cobrança real será feita.</div>
        <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 18 }}>
          <div className="row-between"><span>Plano {s.plan_name} ({s.cycle === 'yearly' ? 'anual' : 'mensal'})</span><strong>{money(s.amount_cents)}</strong></div>
          {s.trialDays > 0 && <div className="row-between small mt-1" style={{ color: 'var(--success)' }}><span>{s.trialDays} dias de teste grátis</span><span>R$ 0,00 hoje</span></div>}
        </div>
        {s.trialDays > 0 && <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => pay(true)}><CheckCircle2 size={18} /> Começar teste grátis de {s.trialDays} dias</button>}
        <button className={`btn btn-lg ${s.trialDays ? 'btn-outline' : 'btn-primary'}`} disabled={busy} onClick={() => pay(false)}>Simular pagamento aprovado ({money(s.amount_cents)})</button>
        <Link to="/painel/assinatura" className="btn btn-ghost">Voltar</Link>
      </div>
    </div>
  );
}
