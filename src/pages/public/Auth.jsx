import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Store, User, Eye, EyeOff, MailCheck } from 'lucide-react';
import { useAuth, useMeta, homeFor } from '../../lib/auth';
import { api } from '../../lib/api';
import { maskPhone } from '../../lib/format';
import { Field, useToast } from '../../components/ui';
import './public.css';

function PasswordInput({ value, onChange, error, placeholder = '••••••••', autoComplete = 'current-password' }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <input className={`input ${error ? 'has-error' : ''}`} type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} required style={{ paddingRight: 44 }} />
      <button type="button" className="icon-btn" style={{ position: 'absolute', right: 4, top: 4 }} onClick={() => setShow(!show)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

const DEMO = [['Profissional (Pro)', 'ana@demo.com'], ['Profissional (Grátis)', 'joao@demo.com'], ['Cliente', 'cliente@demo.com'], ['Admin', 'admin@demo.com'], ['Master', 'master@vitrine.local', 'Master@2026']];

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e?.preventDefault();
    setBusy(true); setError('');
    try {
      const me = await login(email, password);
      navigate(params.get('next') || homeFor(me.user), { replace: true });
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <div className="auth-wrap">
      <div className="card card-pad auth-card stack">
        <h1>Bem-vindo de volta</h1>
        <p className="center muted">Entre para acessar sua conta</p>
        {error && <div className="alert alert-danger">{error}</div>}
        <form className="stack" onSubmit={submit}>
          <Field label="E-mail"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
          <Field label={<span className="row-between">Senha <Link to="/esqueci-senha" className="text-primary small">Esqueci a senha</Link></span>}>
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        </form>
        <p className="center small muted">Não tem conta? <Link to="/cadastro" className="text-primary bold">Cadastre-se grátis</Link></p>
        {import.meta.env.DEV && (
          <div className="demo-box">
            <strong>Contas de demonstração</strong> (senha <code>Demo@2026</code>):
            <div className="row wrap mt-1" style={{ gap: '4px 12px' }}>
              {DEMO.map(([l, e, pw]) => <button key={e} type="button" onClick={() => { setEmail(e); setPassword(pw || 'Demo@2026'); }}>{l}</button>)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Register() {
  const { register } = useAuth();
  const meta = useMeta();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [type, setType] = useState(params.get('tipo') === 'profissional' ? 'professional' : 'client');
  const [f, setF] = useState({ name: '', displayName: '', email: '', password: '', phone: '', categoryId: '', cityId: '', neighborhoodId: '', acceptTerms: false, marketingOptIn: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nbs = (meta?.neighborhoods || []).filter((n) => String(n.city_id) === String(f.cityId));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : k === 'phone' ? maskPhone(e.target.value) : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setError('');
    try {
      const payload = { ...f, type, phone: f.phone || undefined, categoryId: f.categoryId || undefined, cityId: f.cityId || undefined, neighborhoodId: f.neighborhoodId || undefined, displayName: f.displayName || undefined };
      await register(payload);
      const plan = params.get('plano');
      navigate(type === 'professional' ? (plan && plan !== 'free' ? '/painel/assinatura?plano=' + plan : '/painel?bemvindo=1') : (params.get('next') || '/buscar'), { replace: true });
    } catch (err) { setErrors(err.fields); setError(Object.keys(err.fields).length ? '' : err.message); }
    setBusy(false);
  };

  const isPro = type === 'professional';
  return (
    <div className="auth-wrap">
      <div className="card card-pad auth-card wide stack">
        <h1>{isPro ? 'Crie sua vitrine grátis' : 'Crie sua conta'}</h1>
        <p className="center muted">{isPro ? 'Em 2 minutos você começa a receber pedidos de clientes.' : 'Salve favoritos, acompanhe pedidos e avalie profissionais.'}</p>
        <div className="type-switch">
          <button type="button" className={`type-opt ${!isPro ? 'on' : ''}`} onClick={() => setType('client')}><User size={20} /><strong>Quero contratar</strong><span>Procuro profissionais</span></button>
          <button type="button" className={`type-opt ${isPro ? 'on' : ''}`} onClick={() => setType('professional')}><Store size={20} /><strong>Sou profissional</strong><span>Quero divulgar meus serviços</span></button>
        </div>
        {error && <div className="alert alert-danger">{error}</div>}
        <form className="form-grid" onSubmit={submit}>
          <Field label="Seu nome completo *" error={errors.name} className={isPro ? '' : 'span-2'}><input className="input" value={f.name} onChange={set('name')} autoComplete="name" required /></Field>
          {isPro && <Field label="Nome da vitrine" hint="Ex.: Doçuras da Bea. Se vazio, usamos seu nome." error={errors.displayName}><input className="input" value={f.displayName} onChange={set('displayName')} /></Field>}
          <Field label="E-mail *" error={errors.email}><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
          <Field label="Senha *" hint="Mínimo 8 caracteres, com letras e números" error={errors.password}><PasswordInput value={f.password} onChange={set('password')} error={errors.password} autoComplete="new-password" /></Field>
          {isPro && (
            <>
              <Field label="WhatsApp *" error={errors.phone}><input className="input" value={f.phone} onChange={set('phone')} placeholder="(18) 99999-9999" required /></Field>
              <Field label="Categoria principal *" error={errors.categoryId}>
                <select className="select" value={f.categoryId} onChange={set('categoryId')} required>
                  <option value="">Selecione…</option>
                  {meta?.categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Sua cidade *" error={errors.cityId} hint="Depois você pode escolher outras cidades da região que atende.">
                <select className="select" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value, neighborhoodId: '' })} required>
                  <option value="">Selecione…</option>
                  {meta?.cities?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Bairro" error={errors.neighborhoodId}>
                <select className="select" value={f.neighborhoodId} onChange={set('neighborhoodId')} disabled={!nbs.length}>
                  <option value="">{nbs.length ? 'Selecione (opcional)…' : 'Não se aplica'}</option>
                  {nbs.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </Field>
            </>
          )}
          <label className="checkbox span-2"><input type="checkbox" checked={f.acceptTerms} onChange={set('acceptTerms')} required />
            <span>Li e aceito os <Link to="/termos" target="_blank" className="text-primary bold">Termos de Uso</Link> e a <Link to="/privacidade" target="_blank" className="text-primary bold">Política de Privacidade</Link>.{isPro && ' Entendo que os dados da minha vitrine serão públicos.'}</span>
          </label>
          {errors.acceptTerms && <span className="field-error span-2">{errors.acceptTerms}</span>}
          <label className="checkbox span-2"><input type="checkbox" checked={f.marketingOptIn} onChange={set('marketingOptIn')} /> Quero receber novidades e dicas por e-mail (opcional).</label>
          <button className="btn btn-primary btn-lg btn-block span-2" disabled={busy}>{busy ? 'Criando conta…' : isPro ? 'Criar minha vitrine' : 'Criar conta'}</button>
        </form>
        <p className="center small muted">Já tem conta? <Link to="/entrar" className="text-primary bold">Entrar</Link></p>
      </div>
    </div>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const toast = useToast();
  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/auth/forgot-password', { email }); setSent(true); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <div className="auth-wrap">
      <div className="card card-pad auth-card stack">
        {sent ? (
          <div className="empty"><div className="empty-icon"><MailCheck size={26} /></div><h3>Verifique seu e-mail</h3><p className="small">Se houver uma conta com <strong>{email}</strong>, enviamos um link para redefinir a senha. Ele vale por 1 hora.</p></div>
        ) : (
          <>
            <h1>Esqueceu a senha?</h1>
            <p className="center muted">Informe seu e-mail e enviaremos um link para criar uma nova.</p>
            <form className="stack" onSubmit={submit}>
              <Field label="E-mail"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
              <button className="btn btn-primary btn-lg btn-block">Enviar link</button>
            </form>
          </>
        )}
        <p className="center small"><Link to="/entrar" className="text-primary bold">Voltar para o login</Link></p>
      </div>
    </div>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { await api.post('/auth/reset-password', { token: params.get('token'), password }); toast('Senha alterada! Faça login.'); navigate('/entrar'); }
    catch (err) { setError(err.fields.password || err.message); }
  };
  return (
    <div className="auth-wrap">
      <form className="card card-pad auth-card stack" onSubmit={submit}>
        <h1>Criar nova senha</h1>
        <Field label="Nova senha" hint="Mínimo 8 caracteres, com letras e números" error={error}><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>
        <button className="btn btn-primary btn-lg btn-block">Salvar nova senha</button>
      </form>
    </div>
  );
}
