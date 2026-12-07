import { useState } from 'react';
import { MapPin, X, Rocket, CheckCircle2, Store, Users, ArrowRight } from 'lucide-react';
import { useMeta } from '../lib/auth';
import { api } from '../lib/api';
import { maskPhone } from '../lib/format';
import { Field, useToast } from './ui';

/** Localização do navegador (só quando o usuário pede: "Perto de mim"). */
export function useNearMe() {
  const [state, setState] = useState({ loading: false, coords: null, error: null });
  const locate = () => new Promise((resolve) => {
    if (!navigator.geolocation) { setState({ loading: false, coords: null, error: 'Seu navegador não permite localização.' }); return resolve(null); }
    setState((s) => ({ ...s, loading: true, error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4) };
        setState({ loading: false, coords, error: null });
        resolve(coords);
      },
      () => { setState({ loading: false, coords: null, error: 'Não foi possível obter sua localização. Verifique a permissão do navegador.' }); resolve(null); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  });
  return { ...state, locate };
}

/** Sugere a região certa quando o visitante parece estar em outra (cabeçalhos da CDN ou "Perto de mim"). */
export function RegionBanner({ suggestion: forced }) {
  const meta = useMeta();
  const s = forced || meta?.suggestedRegion;
  const key = s ? `region_hint_${s.slug}` : null;
  const [hidden, setHidden] = useState(() => !key || sessionStorage.getItem(key) === '1');
  if (!s || (hidden && !forced)) return null;
  return (
    <div className="region-banner">
      <div className="container row" style={{ gap: 10 }}>
        <MapPin size={16} />
        <span className="grow small">
          Parece que você está perto de <strong>{s.short_name}</strong>. {s.status === 'active' ? 'Veja os profissionais de lá.' : 'A Vitrine está chegando lá — entre na lista de espera.'}
        </span>
        <a className="btn btn-sm btn-accent" href={s.url}>Ir para Vitrine {s.short_name}</a>
        <button className="icon-btn" aria-label="Fechar" onClick={() => { sessionStorage.setItem(key, '1'); setHidden(true); }}><X size={16} /></button>
      </div>
    </div>
  );
}

/** Lista de outras regiões (rodapé). */
export function RegionLinks() {
  const meta = useMeta();
  const others = (meta?.regions || []).filter((r) => r.id !== meta.region?.id);
  if (!others.length) return null;
  return (
    <div className="footer-regions">
      <h4>Vitrine em outras regiões</h4>
      <div className="footer-regions-list">
        {others.map((r) => (
          <a key={r.id} href={r.url}>{r.short_name}{r.status === 'soon' && <small> · em breve</small>}</a>
        ))}
      </div>
    </div>
  );
}

/** Página das regiões que ainda não abriram: capta profissionais (oferta) e clientes (demanda) antes do lançamento. */
export function ComingSoon() {
  const meta = useMeta();
  const toast = useToast();
  const region = meta.region;
  const [form, setForm] = useState({ type: 'professional', name: '', email: '', phone: '', city: meta.cities?.[0]?.name || '', category: '' });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: k === 'phone' ? maskPhone(e.target.value) : e.target.value });
  const isPro = form.type === 'professional';

  const submit = async (e) => {
    e.preventDefault();
    setSending(true); setErrors({});
    try {
      await api.post('/waitlist', { ...form, category: isPro ? form.category : undefined });
      setDone(true);
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields) toast(err.message, 'error');
    } finally { setSending(false); }
  };

  return (
    <section className="soon">
      <div className="container soon-grid">
        <div className="soon-copy">
          <span className="hero-eyebrow"><Rocket size={16} /> Em breve em {region.name}</span>
          <h1>A Vitrine está chegando a <span>{region.short_name}</span>.</h1>
          <p className="hero-sub">
            Estamos preparando o lançamento em {meta.cities.map((c) => c.name).join(', ')}.
            Profissionais que entram na lista de espera ganham <strong>destaque de lançamento</strong> e condições especiais nos planos.
          </p>
          <ul className="soon-points">
            <li><Store size={18} /> Sua vitrine profissional com fotos, serviços e avaliações</li>
            <li><Users size={18} /> Clientes da sua cidade e das cidades vizinhas</li>
            <li><CheckCircle2 size={18} /> Agenda, CRM, recibos e link de pagamento no mesmo lugar</li>
          </ul>
          {meta.regions?.some((r) => r.status === 'active') && (
            <p className="small muted mt-2">
              Já funcionando em: {meta.regions.filter((r) => r.status === 'active').map((r, i) => (
                <span key={r.id}>{i > 0 && ', '}<a className="text-primary bold" href={r.url}>{r.short_name}</a></span>
              ))}
            </p>
          )}
        </div>

        <div className="card card-pad soon-card">
          {done ? (
            <div className="empty">
              <div className="empty-icon"><CheckCircle2 size={28} /></div>
              <h3>Você está na lista!</h3>
              <p>Avisaremos em <strong>{form.email}</strong> assim que a Vitrine {region.short_name} abrir.</p>
            </div>
          ) : (
            <form className="stack" onSubmit={submit}>
              <h3>Entre na lista de espera</h3>
              <div className="segmented">
                <button type="button" className={isPro ? 'active' : ''} onClick={() => setForm({ ...form, type: 'professional' })}>Sou profissional</button>
                <button type="button" className={!isPro ? 'active' : ''} onClick={() => setForm({ ...form, type: 'client' })}>Procuro profissionais</button>
              </div>
              <Field label="Nome" error={errors.name}><input className="input" value={form.name} onChange={set('name')} required /></Field>
              <Field label="E-mail" error={errors.email}><input className="input" type="email" value={form.email} onChange={set('email')} required /></Field>
              <div className="form-grid">
                <Field label="WhatsApp" error={errors.phone}><input className="input" value={form.phone} onChange={set('phone')} placeholder="(00) 00000-0000" /></Field>
                <Field label="Cidade" error={errors.city}>
                  <select className="input" value={form.city} onChange={set('city')}>
                    {meta.cities.map((c) => <option key={c.id}>{c.name}</option>)}
                    <option value="Outra">Outra cidade</option>
                  </select>
                </Field>
              </div>
              {isPro && (
                <Field label="Sua área de atuação" error={errors.category}>
                  <select className="input" value={form.category} onChange={set('category')}>
                    <option value="">Selecione…</option>
                    {meta.categories.map((c) => <option key={c.id}>{c.name}</option>)}
                  </select>
                </Field>
              )}
              <button className="btn btn-primary btn-lg" disabled={sending}>{sending ? 'Enviando…' : <>Quero ser avisado <ArrowRight size={18} /></>}</button>
              <p className="xs muted">Usaremos seus dados apenas para avisar sobre o lançamento. Veja a <a className="text-primary" href="/privacidade">Política de Privacidade</a>.</p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
