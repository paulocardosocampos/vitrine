const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const money = (cents) => (cents === null || cents === undefined ? '—' : brl.format(cents / 100));

export function servicePrice(s) {
  if (s.price_type === 'quote' || s.price_cents == null) return 'Sob orçamento';
  return s.price_type === 'from' ? `A partir de ${money(s.price_cents)}` : money(s.price_cents);
}

export const date = (iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', opts) : '—';
export const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
export const time = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `há ${Math.floor(s / 86400)} dia(s)`;
  return date(iso);
}

export function phone(p) {
  const d = String(p || '').replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return p || '';
}

export const maskPhone = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export function whatsappLink(number, text) {
  let d = String(number || '').replace(/\D/g, '');
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export const LEAD_STATUS = {
  new: { label: 'Novo', badge: 'badge-info' },
  contacted: { label: 'Em contato', badge: 'badge-accent' },
  quoted: { label: 'Orçamento enviado', badge: 'badge-warning' },
  won: { label: 'Fechado', badge: 'badge-success' },
  lost: { label: 'Perdido', badge: 'badge-danger' },
};
export const APPT_STATUS = {
  scheduled: { label: 'Agendado', badge: 'badge-info', color: '#3b6ef5' },
  confirmed: { label: 'Confirmado', badge: 'badge-success', color: '#16a34a' },
  done: { label: 'Concluído', badge: '', color: '#64748b' },
  canceled: { label: 'Cancelado', badge: 'badge-danger', color: '#dc2626' },
  no_show: { label: 'Não compareceu', badge: 'badge-warning', color: '#d97706' },
};
export const PAYMENT_METHODS = { pix: 'PIX', dinheiro: 'Dinheiro', cartao_credito: 'Cartão de crédito', cartao_debito: 'Cartão de débito', transferencia: 'Transferência', outro: 'Outro' };
