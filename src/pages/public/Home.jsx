import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, LocateFixed, ShieldCheck, MessageCircle, Star, CalendarDays, Users, ReceiptText, QrCode, ArrowRight, CheckCircle2, BadgeCheck } from 'lucide-react';
import { useMeta } from '../../lib/auth';
import { api } from '../../lib/api';
import { DynIcon, useFetch } from '../../components/ui';
import ProfessionalCard from '../../components/ProfessionalCard';
import '../../components/ProfessionalCard.css';
import './public.css';

export default function Home() {
  const meta = useMeta();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const featured = useFetch(() => api.get('/professionals?limit=8&sort=relevance'), []);

  const submit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (city) p.set('cidade', city);
    navigate(`/buscar?${p}`);
  };

  const regionName = meta?.region?.name || 'sua cidade';
  const cities = meta?.cities || [];
  const cats = (meta?.categories || []).slice(0, 12);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <span className="hero-eyebrow"><BadgeCheck size={16} /> Profissionais avaliados em {regionName}</span>
          <h1>Encontre o profissional certo, <span>perto de você.</span></h1>
          <p className="hero-sub">Manicures, eletricistas, confeiteiras, diaristas e muito mais. Compare avaliações, veja fotos dos trabalhos e peça orçamento grátis em minutos.</p>
          <form className="hero-search" onSubmit={submit}>
            <label className="hs-field">
              <Search size={20} />
              <input placeholder="Que serviço você procura?" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Serviço" />
            </label>
            <label className="hs-field hs-nb">
              <MapPin size={20} />
              <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Cidade">
                <option value="">{cities.length > 1 ? 'Toda a região' : 'Todos os bairros'}</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <button className="btn btn-primary btn-lg">Buscar</button>
          </form>
          <div className="hero-popular">
            <Link to="/buscar?perto=1" className="hero-near"><LocateFixed size={14} /> Perto de mim</Link>
            <span>Populares:</span>
            {cats.slice(0, 5).map((c) => <Link key={c.id} to={`/buscar?categoria=${c.slug}`}>{c.name}</Link>)}
          </div>
          {meta?.stats && (
            <div className="hero-stats">
              <div><strong>{meta.stats.professionals}+</strong><span>profissionais ativos</span></div>
              <div><strong>{meta.stats.reviews}+</strong><span>avaliações reais</span></div>
              <div><strong>100%</strong><span>grátis para clientes</span></div>
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div><h2>Explore por categoria</h2><p>Os serviços mais procurados em {regionName}</p></div>
            <Link to="/buscar" className="btn btn-outline btn-sm">Ver todos <ArrowRight size={16} /></Link>
          </div>
          <div className="cat-grid">
            {cats.map((c) => (
              <Link key={c.id} to={`/buscar?categoria=${c.slug}`} className="cat-tile">
                <span className="cat-icon"><DynIcon name={c.icon} size={22} /></span>
                <span className="cat-name">{c.name}</span>
                <span className="cat-count">{c.total} {c.total === 1 ? 'profissional' : 'profissionais'}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {cities.length > 1 && (
        <section className="section section-tight">
          <div className="container">
            <div className="section-head"><div><h2>Atendemos toda a região</h2><p>Profissionais que atendem na sua cidade — inclusive quem vem da cidade vizinha</p></div></div>
            <div className="city-chips">
              {cities.map((c) => (
                <Link key={c.id} to={`/buscar?cidade=${c.id}`} className="chip"><MapPin size={14} /> {c.name}</Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <div><h2>Profissionais em destaque</h2><p>Bem avaliados e prontos para te atender</p></div>
            <Link to="/buscar" className="btn btn-outline btn-sm">Ver mais <ArrowRight size={16} /></Link>
          </div>
          <div className="pgrid">
            {featured.loading
              ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 300 }} />)
              : featured.data?.items.map((p) => <ProfessionalCard key={p.id} p={p} />)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head center-head"><div><h2>Como funciona</h2><p>Simples, rápido e sem custo para você</p></div></div>
          <div className="steps">
            {[
              [Search, 'Busque', 'Filtre por serviço, cidade, bairro e avaliação. Veja fotos reais e a tabela de preços.'],
              [MessageCircle, 'Peça orçamento', 'Envie seu pedido pelo site ou fale direto no WhatsApp do profissional.'],
              [Star, 'Avalie', 'Depois do serviço, deixe sua avaliação e ajude outras pessoas da região.'],
            ].map(([I, t, d], i) => (
              <div key={t} className="step">
                <span className="step-n">{i + 1}</span>
                <span className="step-icon"><I size={24} /></span>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="pro-band">
            <div className="pro-band-text">
              <span className="badge badge-accent">Para profissionais</span>
              <h2>Mais clientes e menos papelada.</h2>
              <p>Crie sua vitrine grátis e receba pedidos de clientes da sua região. Nos planos pagos, gerencie todo o seu negócio em um só lugar.</p>
              <ul className="pro-band-list">
                {[[CalendarDays, 'Agenda online'], [Users, 'CRM de clientes'], [ReceiptText, 'Recibos em 1 clique'], [QrCode, 'Cobrança via PIX']].map(([I, t]) => (
                  <li key={t}><I size={18} /> {t}</li>
                ))}
              </ul>
              <div className="row wrap mt-3">
                <Link to="/cadastro?tipo=profissional" className="btn btn-accent btn-lg">Criar minha vitrine grátis</Link>
                <Link to="/para-profissionais" className="btn btn-lg" style={{ color: '#fff', border: '1px solid rgb(255 255 255 / .3)' }}>Saiba mais</Link>
              </div>
            </div>
            <div className="pro-band-card">
              <div className="row-between"><strong>Este mês</strong><span className="badge badge-success">+38%</span></div>
              {[['Visitas na vitrine', '1.248'], ['Cliques no WhatsApp', '214'], ['Pedidos recebidos', '37'], ['Faturamento registrado', 'R$ 6.420']].map(([l, v]) => (
                <div key={l} className="row-between pbc-row"><span>{l}</span><strong>{v}</strong></div>
              ))}
              <p className="xs mt-1" style={{ color: '#94a3b8' }}>Exemplo ilustrativo do painel do profissional</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container trust">
          {[[ShieldCheck, 'Perfis verificados', 'Todos os cadastros passam por análise da nossa equipe antes de aparecer.'],
            [Star, 'Avaliações reais', 'Somente clientes com conta podem avaliar — uma avaliação por cliente.'],
            [CheckCircle2, 'Sem intermediários', 'Você combina direto com o profissional, sem taxas escondidas.']].map(([I, t, d]) => (
            <div key={t} className="trust-item"><I size={26} className="text-primary" /><div><h3>{t}</h3><p>{d}</p></div></div>
          ))}
        </div>
      </section>
    </>
  );
}
