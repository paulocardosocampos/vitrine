import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, MessageCircle, CalendarPlus, Trash2, Phone, Inbox } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { LEAD_STATUS, money, phone, timeAgo, whatsappLink, date, maskPhone } from '../../lib/format';
import { Field, Modal, Spinner, useConfirm, useFetch, useToast, Empty } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import './panel.css';

const COLS = ['new', 'contacted', 'quoted', 'won', 'lost'];

export default function Leads() {
  const toast = useToast();
  const { plan } = useAuth();
  const navigate = useNavigate();
  const [confirm, confirmNode] = useConfirm();
  const { data, loading, reload, setData } = useFetch(() => api.get('/pro/leads'), []);
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);
  if (loading) return <Spinner />;

  const move = async (id, status) => {
    setData((d) => d.map((l) => (l.id === id ? { ...l, status } : l)));
    try { await api.patch(`/pro/leads/${id}`, { status }); } catch (err) { toast(err.message, 'error'); reload(); }
  };
  const remove = async (l) => {
    if (!(await confirm(`Excluir o pedido de ${l.name}?`, { okLabel: 'Excluir' }))) return;
    await api.del(`/pro/leads/${l.id}`); setOpen(null); reload();
  };
  const pipeline = data.filter((l) => !['won', 'lost'].includes(l.status)).reduce((a, l) => a + (l.value_cents || 0), 0);
  const wonValue = data.filter((l) => l.status === 'won').reduce((a, l) => a + (l.value_cents || 0), 0);

  return (
    <>
      <PageHead title="Pedidos e oportunidades" subtitle={`Em negociação: ${money(pipeline)} · Fechado: ${money(wonValue)}`}>
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> Novo pedido manual</button>
      </PageHead>
      {!data.length ? (
        <div className="card"><Empty icon={Inbox} title="Seu funil está vazio">Os pedidos de orçamento feitos na sua vitrine aparecem aqui. Você também pode registrar contatos que chegaram por outros canais.</Empty></div>
      ) : (
        <>
          <p className="small muted mb-2">Arraste os cartões entre as colunas para atualizar o andamento.</p>
          <div className="kanban">
            {COLS.map((c) => {
              const items = data.filter((l) => l.status === c);
              return (
                <div key={c} className={`kcol ${over === c ? 'drop' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setOver(c); }} onDragLeave={() => setOver(null)}
                  onDrop={() => { setOver(null); if (dragId) move(dragId, c); setDragId(null); }}>
                  <div className="kcol-head"><span className={`badge ${LEAD_STATUS[c].badge}`}>{LEAD_STATUS[c].label}</span><span className="muted xs">{items.length}</span></div>
                  {items.map((l) => (
                    <div key={l.id} className="kcard" draggable onDragStart={() => setDragId(l.id)} onClick={() => setOpen(l)}>
                      <div className="row-between"><strong className="small truncate">{l.name}</strong><span className="xs muted">{timeAgo(l.created_at)}</span></div>
                      {l.service && <span className="xs" style={{ color: 'var(--brand-700)' }}>{l.service}</span>}
                      {l.message && <span className="xs muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{l.message}</span>}
                      {l.value_cents ? <span className="xs bold">{money(l.value_cents)}</span> : null}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}

      {open && (
        <LeadModal lead={open} canSchedule={!!plan?.features?.agenda} onClose={() => setOpen(null)} onRemove={() => remove(open)}
          onSave={async (patch) => { try { await api.patch(`/pro/leads/${open.id}`, patch); toast('Pedido atualizado'); setOpen(null); reload(); } catch (e) { toast(e.message, 'error'); } }}
          onSchedule={() => navigate(`/painel/agenda?lead=${open.id}&customer=${open.customer_id || ''}&title=${encodeURIComponent((open.service || 'Atendimento') + ' — ' + open.name.split(' ')[0])}`)} />
      )}
      {creating && <NewLeadModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); reload(); }} />}
      {confirmNode}
    </>
  );
}

function LeadModal({ lead, onClose, onSave, onRemove, onSchedule, canSchedule }) {
  const [status, setStatus] = useState(lead.status);
  const [value, setValue] = useState(lead.value_cents ? lead.value_cents / 100 : '');
  const [lost, setLost] = useState(lead.lost_reason || '');
  return (
    <Modal title={`Pedido de ${lead.name}`} onClose={onClose} footer={<>
      <button className="btn btn-ghost" style={{ marginRight: 'auto', color: 'var(--danger)' }} onClick={onRemove}><Trash2 size={16} /> Excluir</button>
      <button className="btn btn-outline" onClick={onClose}>Fechar</button>
      <button className="btn btn-primary" onClick={() => onSave({ status, value: value === '' ? null : Number(String(value).replace(',', '.')), lost_reason: status === 'lost' ? lost : '' })}>Salvar</button>
    </>}>
      <div className="stack">
        <div className="row wrap">
          <a className="btn btn-whatsapp btn-sm" href={whatsappLink(lead.phone, `Olá ${lead.name.split(' ')[0]}! Recebi seu pedido de orçamento pela Vitrine.`)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>
          <a className="btn btn-outline btn-sm" href={`tel:${lead.phone}`}><Phone size={14} /> {phone(lead.phone)}</a>
          {canSchedule && <button className="btn btn-outline btn-sm" onClick={onSchedule}><CalendarPlus size={14} /> Agendar</button>}
        </div>
        <div className="small muted">Recebido em {date(lead.created_at)}{lead.source === 'manual' ? ' · cadastrado manualmente' : ' · via vitrine'}{lead.email ? ` · ${lead.email}` : ''}</div>
        {lead.service && <div><span className="label">Serviço</span><p>{lead.service}</p></div>}
        {lead.desired_date && <div><span className="label">Data desejada</span><p>{date(lead.desired_date + 'T12:00')}</p></div>}
        {lead.message && <div><span className="label">Mensagem</span><p style={{ whiteSpace: 'pre-line' }}>{lead.message}</p></div>}
        <div className="form-grid">
          <Field label="Etapa">
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              {COLS.map((c) => <option key={c} value={c}>{LEAD_STATUS[c].label}</option>)}
            </select>
          </Field>
          <Field label="Valor estimado (R$)"><input className="input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" /></Field>
          {status === 'lost' && <Field label="Motivo da perda" className="span-2"><input className="input" value={lost} onChange={(e) => setLost(e.target.value)} placeholder="Preço, prazo, sem resposta…" /></Field>}
        </div>
      </div>
    </Modal>
  );
}

function NewLeadModal({ onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '', message: '', value: '' });
  const save = async (e) => {
    e.preventDefault();
    try { await api.post('/pro/leads', { ...f, value: f.value ? Number(f.value.replace(',', '.')) : null }); toast('Pedido registrado'); onDone(); }
    catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Modal title="Registrar pedido" onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="lead-form">Salvar</button></>}>
      <form id="lead-form" className="form-grid" onSubmit={save}>
        <Field label="Nome do cliente *"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <Field label="Telefone *"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: maskPhone(e.target.value) })} required /></Field>
        <Field label="O que o cliente pediu?" className="span-2"><textarea className="textarea" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
        <Field label="Valor estimado (R$)"><input className="input" inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
      </form>
    </Modal>
  );
}
