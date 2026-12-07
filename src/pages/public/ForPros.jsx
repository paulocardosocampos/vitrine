import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, X, Search, CalendarDays, Users, ReceiptText, QrCode, BarChart3, Star, Inbox, Crown, ShieldCheck, Smartphone } from 'lucide-react';
import { api } from '../../lib/api';
import { money } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import './public.css';

export const FEATURE_LABELS = [
  ['maxServices', (v) => `Até ${v} serviços na vitrine`],
  ['maxPhotos', (v) => `Até ${v} fotos na galeria`],
  ['maxServiceCities', (v) => (v >= 99 ? 'Aparece em todas as cidades da região' : v > 1 ? `Aparece em até ${v} cidades da região` : 'Aparece na sua cidade')],
  ['leads', () => 'Pedidos de orçamento ilimitados'],
  ['agenda', () => 'Agenda online com controle de horários'],
  ['crm', () => 'CRM: histórico e anotações de clientes'],
  ['receipts', () => 'Emissão de recibos em PDF'],
  ['paymentLinks', () => 'Links de pagamento com PIX e QR Code'],
  ['reports', () => 'Relatórios de visitas e conversão'],
  ['featured', () => 'Destaque no topo das buscas'],
  ['verifiedBadge', () => 'Selo de profissional verificado'],
];

export function PricingCards({ plans, cycle, current, onChoose, busy }) {
  return (
    <div className="pricing">
      {plans.map((pl) => {
        const price = cycle === 'yearly' ? pl.price_yearly_cents : pl.price_monthly_cents;
        const monthly = cycle === 'yearly' ? Math.round(pl.price_yearly_cents / 12) : pl.price_monthly_cents;
        const isCurrent = current === pl.code;
        const f = { ...pl.features, leads: true };
        return (
          <div key={pl.code} className={`price-card ${pl.highlight ? 'highlight' : ''}`}>
            {pl.highlight ? <span className="badge badge-brand ribbon">Mais escolhido</span> : null}
            <div>
              <h3 className="row" style={{ gap: 8 }}>{pl.code === 'premium' && <Crown size={18} color="#d99a06" />}{pl.name}</h3>
              <p className="small muted">{pl.tagline}</p>
            </div>
            <div className="price-value">
              {price ? money(monthly) : 'R$ 0'}<small>/mês</small>
              {cycle === 'yearly' && price ? <div className="xs muted" style={{ fontWeight: 500 }}>{money(price)} cobrados por ano</div> : null}
            </div>
            {pl.trial_days ? <span className="badge badge-success" style={{ alignSelf: 'flex-start' }}>{pl.trial_days} dias grátis para testar</span> : null}
            <ul className="price-list">
              {FEATURE_LABELS.map(([k, label]) => {
                const v = f[k];
                const on = typeof v === 'number' ? v > 0 : !!v;
                return <li key={k} className={on ? '' : 'off'}>{on ? <Check size={18} color="#16a34a" /> : <X size={18} />}<span>{label(v)}</span></li>;
              })}
            </ul>
            <button className={`btn btn-lg btn-block ${pl.highlight ? 'btn-primary' : 'btn-outline'}`} disabled={isCurrent || busy} onClick={() => onChoose(pl)}>
              {isCurrent ? 'Plano atual' : pl.code === 'free' ? 'Começar grátis' : pl.trial_days ? `Testar ${pl.trial_days} dias grátis` : 'Assinar agora'}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function CycleToggle({ cycle, setCycle }) {
  return (
    <div className="cycle-toggle">
      <button className={cycle === 'monthly' ? 'on' : ''} onClick={() => setCycle('monthly')}>Mensal</button>
      <button className={cycle === 'yearly' ? 'on' : ''} onClick={() => setCycle('yearly')}>Anual <span className="badge badge-success" style={{ marginLeft: 4 }}>2 meses grátis</span></button>
    </div>
  );
}

export default function ForPros() {
  const [plans, setPlans] = useState([]);
  const [cycle, setCycle] = useState('monthly');
  const { user } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  useEffect(() => { api.get('/plans').then(setPlans); }, []);
  useEffect(() => { if (loc.pathname === '/planos' && plans.length) document.getElementById('planos')?.scrollIntoView(); }, [loc.pathname, plans.length]);

  const choose = (pl) => {
    if (user?.role === 'professional') return navigate('/painel/assinatura');
    navigate(`/cadastro?tipo=profissional&plano=${pl.code}`);
  };

  return (
    <>
      <section className="hero" style={{ padding: '80px 0 64px' }}>
        <div className="container hero-inner">
          <span className="hero-eyebrow">Para quem presta serviços</span>
          <h1>Sua vitrine digital e seu <span>escritório de bolso</span>.</h1>
          <p className="hero-sub">Apareça para clientes da sua cidade, receba pedidos de orçamento e organize agenda, clientes, recibos e cobranças, tudo pelo celular.</p>
          <div className="row wrap mt-3" style={{ justifyContent: 'center' }}>
            <Link to="/cadastro?tipo=profissional" className="btn btn-accent btn-lg">Criar vitrine grátis</Link>
            <a href="#planos" className="btn btn-lg" style={{ color: '#fff', border: '1px solid rgb(255 255 255 / .3)' }}>Ver planos</a>
          </div>
          <p className="small mt-2" style={{ color: '#a5b4fc' }}>Sem cartão de crédito para começar · Cancele quando quiser</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head center-head"><div><h2>Tudo o que você precisa para crescer</h2><p>Marketplace + ferramentas de gestão em uma única plataforma</p></div></div>
          <div className="feature-grid">
            {[
              [Search, 'Seja encontrado', 'Perfil otimizado para aparecer nas buscas por categoria e bairro, com fotos, preços e avaliações.'],
              [Inbox, 'Funil de pedidos', 'Receba orçamentos organizados e acompanhe cada oportunidade até fechar o serviço.'],
              [CalendarDays, 'Agenda online', 'Visualize o dia, a semana e o mês. Evite conflitos de horário e faltas.'],
              [Users, 'CRM de clientes', 'Histórico de atendimentos, gastos e anotações de cada cliente em um só lugar.'],
              [ReceiptText, 'Recibos profissionais', 'Emita recibos numerados com seus dados em segundos e envie em PDF.'],
              [QrCode, 'Cobrança via PIX', 'Gere links de pagamento com QR Code PIX e compartilhe no WhatsApp.'],
              [BarChart3, 'Relatórios', 'Saiba quantas pessoas viram seu perfil, clicaram no WhatsApp e quanto você faturou.'],
              [Star, 'Reputação', 'Avaliações reais de clientes, com direito de resposta, constroem confiança.'],
              [Smartphone, 'Feito para o celular', 'Gerencie tudo pelo smartphone, sem instalar nada.'],
            ].map(([I, t, d]) => (
              <div key={t} className="feature"><span className="step-icon"><I size={22} /></span><h3>{t}</h3><p>{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="planos">
        <div className="container">
          <div className="section-head center-head" style={{ flexDirection: 'column', alignItems: 'center' }}>
            <div><h2>Planos simples, sem fidelidade</h2><p>Comece grátis e evolua quando fizer sentido para o seu negócio</p></div>
            <CycleToggle cycle={cycle} setCycle={setCycle} />
          </div>
          <PricingCards plans={plans} cycle={cycle} onChoose={choose} />
          <p className="center small muted mt-3 row" style={{ justifyContent: 'center' }}><ShieldCheck size={16} /> Pagamento seguro processado pelo Mercado Pago · PIX, cartão ou boleto</p>
        </div>
      </section>

      <section className="section">
        <div className="container faq" style={{ maxWidth: 780 }}>
          <h2 className="center mb-3">Perguntas frequentes</h2>
          {[
            ['O plano grátis é grátis mesmo?', 'Sim. Você cria sua vitrine, cadastra serviços e recebe pedidos de orçamento sem pagar nada, para sempre.'],
            ['Como funciona o período de teste?', 'Nos planos pagos você testa todas as ferramentas gratuitamente. Se não quiser continuar, basta cancelar antes do fim do teste.'],
            ['Vocês cobram comissão sobre meus serviços?', 'Não. Você negocia e recebe diretamente do cliente. Cobramos apenas a assinatura do plano escolhido.'],
            ['Posso cancelar quando quiser?', 'Sim, sem multa. O acesso aos recursos pagos continua até o fim do período já pago.'],
            ['Por que meu perfil passa por análise?', 'Para manter a qualidade e a segurança do marketplace, nossa equipe confere cada cadastro antes de publicá-lo.'],
          ].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>
    </>
  );
}
