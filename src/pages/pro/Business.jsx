import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus, Search, Users, Pencil, Trash2, MessageCircle, ReceiptText, Printer, Link2, Copy, CheckCircle2, XCircle, ExternalLink, ArrowLeft } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { money, date, dateTime, phone, maskPhone, whatsappLink, PAYMENT_METHODS, APPT_STATUS, LEAD_STATUS } from '../../lib/format';
import { Avatar, Empty, Field, Modal, Spinner, UpgradeGate, useConfirm, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import './panel.css';

const num = (v) => (v === '' || v == null ? null : Number(String(v).replace(/\./g, '').replace(',', '.')));

// ======================= CRM =======================
export function Customers() {
  const { plan } = useAuth();
  return <UpgradeGate feature="crm" plan={plan} title="O CRM de clientes"><CustomersInner /></UpgradeGate>;
}

function CustomersInner() {
  const toast = useToast();
  const [confirm, confirmNode] = useConfirm();
  const [search, setSearch] = useState('');
  const { data, loading, reload } = useFetch(() => api.get(`/pro/customers?q=${encodeURIComponent(search)}`), [search]);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);

  const remove = async (c) => {
    if (!(await confirm(`Excluir ${c.name} e todo o histórico vinculado?`, { okLabel: 'Excluir' }))) return;
    await api.del(`/pro/customers/${c.id}`); toast('Cliente excluído'); setView(null); reload();
  };

  return (
    <>
      <PageHead title="Clientes" subtitle="Sua carteira de clientes com histórico completo">
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', phone: '', email: '', document: '', birthday: '', tags: '', notes: '' })}><Plus size={16} /> Novo cliente</button>
      </PageHead>
      <div className="card">
        <div className="card-header">
          <div className="row grow" style={{ maxWidth: 380 }}><Search size={18} className="muted" /><input className="input" placeholder="Buscar por nome, telefone ou etiqueta" defaultValue={search} onChange={(e) => { clearTimeout(window.__cs); const v = e.target.value; window.__cs = setTimeout(() => setSearch(v), 300); }} /></div>
          <span className="small muted">{data?.length || 0} clientes</span>
        </div>
        {loading ? <Spinner /> : !data.length ? (
          <Empty icon={Users} title="Nenhum cliente por aqui">Clientes entram automaticamente quando pedem orçamento na sua vitrine. Você também pode cadastrá-los manualmente.</Empty>
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Cliente</th><th>Contato</th><th>Atendimentos</th><th>Último</th><th>Total gasto</th><th /></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => setView(c.id)}>
                  <td><div className="row"><Avatar name={c.name} size={34} /><div><strong>{c.name}</strong>{c.tags && <div className="row wrap" style={{ gap: 4 }}>{c.tags.split(',').map((t) => <span key={t} className="badge" style={{ fontSize: '.68rem' }}>{t.trim()}</span>)}</div>}</div></div></td>
                  <td className="small">{phone(c.phone)}<div className="xs muted">{c.email}</div></td>
                  <td>{c.visits}</td>
                  <td className="muted small">{c.last_visit ? date(c.last_visit) : '—'}</td>
                  <td className="bold">{money(c.total_spent_cents)}</td>
                  <td onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                    {c.phone && <a className="icon-btn" href={whatsappLink(c.phone)} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={16} /></a>}
                    <button className="icon-btn" onClick={() => setEdit(c)} aria-label="Editar"><Pencil size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
      {edit && <CustomerModal c={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {view && <CustomerDetail id={view} onClose={() => setView(null)} onEdit={(c) => { setView(null); setEdit(c); }} onRemove={remove} />}
      {confirmNode}
    </>
  );
}

function CustomerModal({ c, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ ...c, phone: c.phone ? maskPhone(c.phone) : '', email: c.email || '', document: c.document || '', birthday: c.birthday || '', tags: c.tags || '', notes: c.notes || '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: k === 'phone' ? maskPhone(e.target.value) : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { name: f.name, phone: f.phone, email: f.email, document: f.document, birthday: f.birthday, tags: f.tags, notes: f.notes };
    try { c.id ? await api.put(`/pro/customers/${c.id}`, body) : await api.post('/pro/customers', body); toast('Cliente salvo'); onSaved(); }
    catch (err) { setErrors(err.fields); toast(err.message, 'error'); }
  };
  return (
    <Modal title={c.id ? 'Editar cliente' : 'Novo cliente'} onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="cust-form">Salvar</button></>}>
      <form id="cust-form" className="form-grid" onSubmit={save}>
        <Field label="Nome *" className="span-2" error={errors.name}><input className="input" value={f.name} onChange={set('name')} required /></Field>
        <Field label="Telefone / WhatsApp"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="E-mail" error={errors.email}><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="CPF/CNPJ" hint="Para emissão de recibos"><input className="input" value={f.document} onChange={set('document')} /></Field>
        <Field label="Aniversário"><input className="input" type="date" value={f.birthday} onChange={set('birthday')} /></Field>
        <Field label="Etiquetas" className="span-2" hint="Separe por vírgula. Ex.: VIP, mensalista"><input className="input" value={f.tags} onChange={set('tags')} /></Field>
        <Field label="Anotações" className="span-2" hint="Preferências, alergias, endereço… visível só para você."><textarea className="textarea" value={f.notes} onChange={set('notes')} /></Field>
      </form>
    </Modal>
  );
}

function CustomerDetail({ id, onClose, onEdit, onRemove }) {
  const { data: c, loading } = useFetch(() => api.get(`/pro/customers/${id}`), [id]);
  return (
    <Modal title="Ficha do cliente" size="lg" onClose={onClose} footer={c && <>
      <button className="btn btn-ghost" style={{ marginRight: 'auto', color: 'var(--danger)' }} onClick={() => onRemove(c)}><Trash2 size={16} /> Excluir</button>
      <button className="btn btn-outline" onClick={() => onEdit(c)}><Pencil size={16} /> Editar</button>
      {c.phone && <a className="btn btn-whatsapp" href={whatsappLink(c.phone)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
    </>}>
      {loading ? <Spinner /> : (
        <div className="stack-lg">
          <div className="row"><Avatar name={c.name} size={56} /><div><h3>{c.name}</h3><p className="small muted">{phone(c.phone)} {c.email && `· ${c.email}`} {c.birthday && `· 🎂 ${date(c.birthday + 'T12:00', { day: '2-digit', month: 'long' })}`}</p></div></div>
          {c.notes && <div className="alert alert-info" style={{ whiteSpace: 'pre-line' }}>{c.notes}</div>}
          <div className="grid-2-even">
            <div>
              <h4 className="mb-1">Atendimentos ({c.appointments.length})</h4>
              {!c.appointments.length ? <p className="small muted">Nenhum ainda.</p> : c.appointments.map((a) => (
                <div key={a.id} className="list-row small"><div className="grow">{a.title}<div className="xs muted">{dateTime(a.starts_at)}</div></div><span className={`badge ${APPT_STATUS[a.status].badge}`}>{APPT_STATUS[a.status].label}</span></div>
              ))}
            </div>
            <div>
              <h4 className="mb-1">Recibos ({c.receipts.length})</h4>
              {!c.receipts.length ? <p className="small muted">Nenhum ainda.</p> : c.receipts.map((r) => (
                <div key={r.id} className="list-row small"><div className="grow">Nº {r.number} · {r.description}<div className="xs muted">{date(r.issued_at)}</div></div><strong>{money(r.amount_cents)}</strong></div>
              ))}
              <h4 className="mb-1 mt-2">Pedidos ({c.leads.length})</h4>
              {c.leads.map((l) => <div key={l.id} className="list-row small"><div className="grow truncate">{l.message || 'Pedido'}<div className="xs muted">{date(l.created_at)}</div></div><span className={`badge ${LEAD_STATUS[l.status].badge}`}>{LEAD_STATUS[l.status].label}</span></div>)}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ======================= Recibos =======================
export function Receipts() {
  const { plan } = useAuth();
  return <UpgradeGate feature="receipts" plan={plan} title="A emissão de recibos"><ReceiptsInner /></UpgradeGate>;
}

function ReceiptsInner() {
  const toast = useToast();
  const [confirm, confirmNode] = useConfirm();
  const { data, loading, reload } = useFetch(() => api.get('/pro/receipts'), []);
  const [creating, setCreating] = useState(false);
  if (loading) return <Spinner />;
  const total = data.reduce((a, r) => a + r.amount_cents, 0);
  const remove = async (r) => {
    if (!(await confirm(`Excluir o recibo nº ${r.number}?`, { okLabel: 'Excluir' }))) return;
    await api.del(`/pro/receipts/${r.id}`); toast('Recibo excluído'); reload();
  };
  return (
    <>
      <PageHead title="Recibos" subtitle={`${data.length} recibos emitidos · ${money(total)} no total`}>
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> Emitir recibo</button>
      </PageHead>
      <div className="card">
        {!data.length ? <Empty icon={ReceiptText} title="Nenhum recibo emitido" action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Emitir primeiro recibo</button>}>Gere recibos numerados com seus dados e envie para o cliente em PDF.</Empty> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Nº</th><th>Cliente</th><th>Descrição</th><th>Forma</th><th>Data</th><th>Valor</th><th /></tr></thead>
            <tbody>{data.map((r) => (
              <tr key={r.id}>
                <td className="bold">{String(r.number).padStart(4, '0')}</td>
                <td>{r.customer_name}</td>
                <td className="small">{r.description}</td>
                <td className="small muted">{PAYMENT_METHODS[r.payment_method]}</td>
                <td className="small muted">{date(r.issued_at)}</td>
                <td className="bold">{money(r.amount_cents)}</td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  <Link className="btn btn-outline btn-sm" to={`/painel/recibos/${r.id}`}><Printer size={14} /> Ver / PDF</Link>
                  <button className="icon-btn danger" onClick={() => remove(r)} aria-label="Excluir"><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {creating && <ReceiptModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} />}
      {confirmNode}
    </>
  );
}

function ReceiptModal({ onClose, onDone }) {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [f, setF] = useState({ customer_id: '', customer_name: '', customer_document: '', description: '', amount: '', payment_method: 'pix', issued_at: new Date().toISOString().slice(0, 10) });
  useEffect(() => { api.get('/pro/customers').then(setCustomers).catch(() => {}); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pick = (id) => { const c = customers.find((x) => x.id === id); setF({ ...f, customer_id: id, customer_name: c?.name || f.customer_name, customer_document: c?.document || f.customer_document }); };
  const save = async (e) => {
    e.preventDefault();
    try { const r = await api.post('/pro/receipts', { ...f, customer_id: f.customer_id || null, amount: num(f.amount), issued_at: new Date(f.issued_at + 'T12:00').toISOString() }); toast(`Recibo nº ${r.number} emitido`); onDone(); }
    catch (err) { toast(Object.values(err.fields)[0] || err.message, 'error'); }
  };
  return (
    <Modal title="Emitir recibo" onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="rc-form">Emitir</button></>}>
      <form id="rc-form" className="form-grid" onSubmit={save}>
        {customers.length > 0 && <Field label="Cliente cadastrado" className="span-2"><select className="select" value={f.customer_id} onChange={(e) => pick(e.target.value)}><option value="">— Digitar manualmente —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
        <Field label="Nome do pagador *"><input className="input" value={f.customer_name} onChange={set('customer_name')} required /></Field>
        <Field label="CPF/CNPJ do pagador"><input className="input" value={f.customer_document} onChange={set('customer_document')} /></Field>
        <Field label="Referente a *" className="span-2"><input className="input" value={f.description} onChange={set('description')} required placeholder="Ex.: Alongamento em gel" /></Field>
        <Field label="Valor (R$) *"><input className="input" inputMode="decimal" value={f.amount} onChange={set('amount')} required placeholder="0,00" /></Field>
        <Field label="Forma de pagamento"><select className="select" value={f.payment_method} onChange={set('payment_method')}>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Data"><input className="input" type="date" value={f.issued_at} onChange={set('issued_at')} /></Field>
      </form>
    </Modal>
  );
}

const extenso = (cents) => {
  // Valor por extenso simplificado (até milhões), padrão de recibos.
  const u = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const d = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const c = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const tri = (n) => {
    if (n === 100) return 'cem';
    const parts = [];
    if (n >= 100) parts.push(c[Math.floor(n / 100)]);
    const r = n % 100;
    if (r >= 20) parts.push(d[Math.floor(r / 10)] + (r % 10 ? ' e ' + u[r % 10] : ''));
    else if (r) parts.push(u[r]);
    return parts.join(' e ');
  };
  const words = (n) => {
    if (!n) return 'zero';
    const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), rest = n % 1000;
    return [mi && `${tri(mi)} ${mi > 1 ? 'milhões' : 'milhão'}`, mil && (mil === 1 ? 'mil' : `${tri(mil)} mil`), rest && tri(rest)].filter(Boolean).join(' e ');
  };
  const reais = Math.floor(cents / 100), cent = cents % 100;
  return [reais && `${words(reais)} ${reais === 1 ? 'real' : 'reais'}`, cent && `${words(cent)} ${cent === 1 ? 'centavo' : 'centavos'}`].filter(Boolean).join(' e ');
};

export function ReceiptPrint() {
  const { id } = useParams();
  const { data: r, loading } = useFetch(() => api.get(`/pro/receipts/${id}`), [id]);
  if (loading) return <Spinner />;
  const i = r.issuer;
  return (
    <>
      <div className="row-between mb-2 no-print">
        <Link to="/painel/recibos" className="btn btn-ghost"><ArrowLeft size={16} /> Voltar</Link>
        <button className="btn btn-primary" onClick={() => window.print()}><Printer size={16} /> Imprimir / Salvar PDF</button>
      </div>
      <div className="receipt">
        <div className="row-between"><h1>Recibo</h1><div style={{ textAlign: 'right' }}><div className="small">Nº {String(r.number).padStart(4, '0')}</div><div className="receipt-amount">{money(r.amount_cents)}</div></div></div>
        <p style={{ marginTop: 32, fontSize: '1.05rem', lineHeight: 1.9 }}>
          Recebi(emos) de <strong>{r.customer_name}</strong>{r.customer_document ? <>, CPF/CNPJ <strong>{r.customer_document}</strong></> : null}, a importância de <strong>{money(r.amount_cents)}</strong> ({extenso(r.amount_cents)}), referente a <strong>{r.description}</strong>, paga via {PAYMENT_METHODS[r.payment_method]?.toLowerCase()}.
        </p>
        <p style={{ marginTop: 16 }}>Para clareza, firmo(amos) o presente.</p>
        <p style={{ marginTop: 24, textAlign: 'right' }}>{i.city || ''}{i.state ? `/${i.state}` : ''}, {date(r.issued_at, { day: '2-digit', month: 'long', year: 'numeric' })}.</p>
        <div className="receipt-sign"><div><strong>{i.display_name}</strong>{i.document && <div className="small">CPF/CNPJ: {i.document}</div>}<div className="small">{phone(i.whatsapp)} · {i.email}</div></div></div>
      </div>
    </>
  );
}

// ======================= Links de pagamento =======================
export function PaymentLinks() {
  const { plan } = useAuth();
  return <UpgradeGate feature="paymentLinks" plan={plan} title="Links de pagamento"><PaymentLinksInner /></UpgradeGate>;
}

function PaymentLinksInner() {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => api.get('/pro/payment-links'), []);
  const [creating, setCreating] = useState(false);
  if (loading) return <Spinner />;
  const url = (l) => `${window.location.origin}/pagar/${l.id}`;
  const setStatus = async (l, status) => { await api.patch(`/pro/payment-links/${l.id}`, { status }); toast(status === 'paid' ? 'Marcado como pago' : 'Cobrança atualizada'); reload(); };
  const open = data.filter((l) => l.status === 'open').reduce((a, l) => a + l.amount_cents, 0);
  return (
    <>
      <PageHead title="Links de pagamento" subtitle={`A receber: ${money(open)}`}>
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> Nova cobrança</button>
      </PageHead>
      <div className="alert alert-info mb-2">Gere uma cobrança com QR Code PIX (e cartão, se você conectou o Mercado Pago) e envie o link ao cliente pelo WhatsApp. O dinheiro cai direto na sua conta.</div>
      <div className="card">
        {!data.length ? <Empty icon={Link2} title="Nenhuma cobrança criada" action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Criar cobrança</button>}>Cadastre sua chave PIX em Meu Perfil e comece a cobrar com profissionalismo.</Empty> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Cobrança</th><th>Cliente</th><th>Valor</th><th>Status</th><th>Criada</th><th /></tr></thead>
            <tbody>{data.map((l) => (
              <tr key={l.id}>
                <td><strong>{l.title}</strong></td>
                <td className="small">{l.customer_name || '—'}</td>
                <td className="bold">{money(l.amount_cents)}</td>
                <td>{l.status === 'paid' ? <span className="badge badge-success">Pago</span> : l.status === 'canceled' ? <span className="badge">Cancelado</span> : <span className="badge badge-warning">Aguardando</span>}</td>
                <td className="small muted">{date(l.created_at)}</td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  <button className="icon-btn" title="Copiar link" onClick={() => { navigator.clipboard.writeText(url(l)); toast('Link copiado'); }}><Copy size={16} /></button>
                  <a className="icon-btn" title="Abrir" href={url(l)} target="_blank" rel="noreferrer"><ExternalLink size={16} /></a>
                  <a className="icon-btn" title="Enviar no WhatsApp" href={whatsappLink('', `Olá! Segue o link para pagamento de "${l.title}" (${money(l.amount_cents)}): ${url(l)}`).replace('wa.me/55', 'wa.me/')} target="_blank" rel="noreferrer"><MessageCircle size={16} /></a>
                  {l.status === 'open' && <button className="icon-btn" title="Marcar como pago" onClick={() => setStatus(l, 'paid')}><CheckCircle2 size={16} color="#16a34a" /></button>}
                  {l.status === 'open' && <button className="icon-btn danger" title="Cancelar" onClick={() => setStatus(l, 'canceled')}><XCircle size={16} /></button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {creating && <PayLinkModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} />}
    </>
  );
}

function PayLinkModal({ onClose, onDone }) {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [f, setF] = useState({ title: '', description: '', amount: '', customer_id: '' });
  useEffect(() => { api.get('/pro/customers').then(setCustomers).catch(() => {}); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try { await api.post('/pro/payment-links', { ...f, amount: num(f.amount), customer_id: f.customer_id || null }); toast('Cobrança criada'); onDone(); }
    catch (err) { toast(Object.values(err.fields)[0] || err.message, 'error'); }
  };
  return (
    <Modal title="Nova cobrança" onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="pl-form">Gerar link</button></>}>
      <form id="pl-form" className="form-grid" onSubmit={save}>
        <Field label="Título *" className="span-2"><input className="input" value={f.title} onChange={set('title')} required placeholder="Ex.: Sinal — decoração de aniversário" /></Field>
        <Field label="Valor (R$) *"><input className="input" inputMode="decimal" value={f.amount} onChange={set('amount')} required placeholder="0,00" /></Field>
        <Field label="Cliente"><select className="select" value={f.customer_id} onChange={set('customer_id')}><option value="">—</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Descrição" className="span-2"><textarea className="textarea" style={{ minHeight: 70 }} value={f.description} onChange={set('description')} /></Field>
      </form>
    </Modal>
  );
}
