import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, CheckCircle2, AlertCircle, Lock, Sparkles, Star, Inbox, Briefcase, Scissors, Eye, Waves, Palette, Cake, Utensils, ChefHat, PartyPopper, Home, Baby, HeartHandshake, Shirt, Zap, Droplets, Hammer, PaintRoller, Trees, Laptop, PenTool, Camera, Dumbbell, GraduationCap, Car, Dog, Wrench, Flower2 } from 'lucide-react';

export const CATEGORY_ICONS = { sparkles: Sparkles, scissors: Scissors, eye: Eye, waves: Waves, palette: Palette, cake: Cake, utensils: Utensils, 'chef-hat': ChefHat, 'party-popper': PartyPopper, home: Home, baby: Baby, 'heart-handshake': HeartHandshake, shirt: Shirt, zap: Zap, droplets: Droplets, hammer: Hammer, 'paint-roller': PaintRoller, trees: Trees, laptop: Laptop, 'pen-tool': PenTool, camera: Camera, dumbbell: Dumbbell, 'graduation-cap': GraduationCap, car: Car, dog: Dog, wrench: Wrench, flower: Flower2, briefcase: Briefcase };
import { initials } from '../lib/format';

// ---------- Toasts ----------
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random();
    setItems((t) => [...t, { id, message, type }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- Modal ----------
export function Modal({ title, onClose, children, footer, size }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size === 'lg' ? 'modal-lg' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = (message, { title = 'Confirmar', danger = true, okLabel = 'Confirmar' } = {}) =>
    new Promise((resolve) => setState({ message, title, danger, okLabel, resolve }));
  const close = (v) => { state?.resolve(v); setState(null); };
  const node = state && (
    <Modal title={state.title} onClose={() => close(false)} footer={<>
      <button className="btn btn-outline" onClick={() => close(false)}>Cancelar</button>
      <button className={`btn ${state.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>{state.okLabel}</button>
    </>}>
      <p>{state.message}</p>
    </Modal>
  );
  return [confirm, node];
}

// ---------- Small pieces ----------
export const Spinner = () => <div className="page-loading"><div className="spinner" /></div>;

export function Empty({ icon: I = Inbox, title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><I size={26} /></div>
      <h3>{title}</h3>
      {children && <p className="small" style={{ maxWidth: 420 }}>{children}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function Avatar({ src, name, size = 40 }) {
  const [err, setErr] = useState(false);
  if (src && !err) return <img src={src} alt={name} className="avatar" width={size} height={size} style={{ width: size, height: size }} onError={() => setErr(true)} />;
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

export function Field({ label, error, hint, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function Stars({ value = 0, size = 16, onChange }) {
  return (
    <span className="row" style={{ gap: 2 }} aria-label={`${value} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={i <= Math.round(value) ? '#f5b014' : 'none'} color={i <= Math.round(value) ? '#f5b014' : '#cbd5e1'}
          style={onChange ? { cursor: 'pointer' } : undefined} onClick={onChange ? () => onChange(i) : undefined} />
      ))}
    </span>
  );
}

/** Ícone lucide a partir do nome em kebab-case (ex.: "party-popper"). */
export function DynIcon({ name, size = 20, ...rest }) {
  const I = CATEGORY_ICONS[name] || Briefcase;
  return <I size={size} {...rest} />;
}

export function StatTile({ label, value, sub, icon: I }) {
  return (
    <div className="stat">
      <span className="stat-label">{I && <I size={15} />}{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

/** Gráfico de barras de série única com tooltip por barra. */
export function BarChart({ data, label = (d) => d.label, value = (d) => d.value, format = (v) => v, height = 160 }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map(value));
  const nice = Math.ceil(max / 5) * 5 || 5;
  if (!data.length) return <p className="muted small">Ainda não há dados para o período.</p>;
  return (
    <div className="chart">
      <div className="chart-bars" style={{ height, position: 'relative' }}>
        {[0.5, 1].map((f) => (
          <div key={f} className="chart-gridline" style={{ bottom: `${f * 100}%` }}><span style={{ position: 'absolute', top: -16, left: 0 }}>{format(Math.round(nice * f))}</span></div>
        ))}
        {data.map((d, i) => (
          <div key={i} className="chart-col" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <div className="chart-bar" style={{ height: `${(value(d) / nice) * 100}%` }} />
            {hover === i && <div className="chart-tip"><strong>{format(value(d))}</strong> · {label(d)}</div>}
          </div>
        ))}
      </div>
      <div className="chart-axis"><span>{label(data[0])}</span><span>{label(data[data.length - 1])}</span></div>
    </div>
  );
}

/** Bloqueia uma tela quando o plano não inclui o recurso. */
export function UpgradeGate({ feature, plan, title, children }) {
  if (plan?.features?.[feature]) return children;
  return (
    <div className="card card-pad">
      <Empty icon={Lock} title={`${title} é um recurso dos planos pagos`}
        action={<Link to="/painel/assinatura" className="btn btn-primary"><Sparkles size={16} /> Ver planos e testar grátis</Link>}>
        Faça upgrade para o plano Profissional e libere agenda online, CRM de clientes, recibos e links de pagamento PIX.
      </Empty>
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <div className="row" style={{ justifyContent: 'center', marginTop: 24 }}>
      <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>Anterior</button>
      <span className="small muted">Página {page} de {pages}</span>
      <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Próxima</button>
    </div>
  );
}

/** Hook simples para carregar dados da API. */
export function useFetch(fn, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    return fn().then((data) => setState({ loading: false, data, error: null })).catch((error) => setState({ loading: false, data: null, error }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}
