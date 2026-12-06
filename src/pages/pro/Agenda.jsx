import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { Plus, Trash2, MessageCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { APPT_STATUS, whatsappLink, dateTime } from '../../lib/format';
import { Field, Modal, Spinner, UpgradeGate, useConfirm, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import './panel.css';

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (d) => startOfWeek(d, { weekStartsOn: 0 }), getDay, locales: { 'pt-BR': ptBR } });
const messages = { today: 'Hoje', previous: '‹', next: '›', month: 'Mês', week: 'Semana', day: 'Dia', agenda: 'Lista', date: 'Data', time: 'Hora', event: 'Atendimento', noEventsInRange: 'Nenhum atendimento neste período.', showMore: (n) => `+${n} mais` };

const toLocalInput = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

export default function Agenda() {
  const { plan } = useAuth();
  return <UpgradeGate feature="agenda" plan={plan} title="A agenda online"><AgendaInner /></UpgradeGate>;
}

function AgendaInner() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [events, setEvents] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(window.innerWidth < 700 ? 'day' : 'week');

  const load = () => api.get('/pro/appointments').then(setEvents);
  useEffect(() => {
    load();
    api.get('/pro/customers').then(setCustomers).catch(() => {});
    api.get('/pro/services').then(setServices);
  }, []);

  // Vindo do funil de pedidos: abre o formulário já preenchido.
  useEffect(() => {
    if (params.get('lead')) {
      const start = new Date(); start.setDate(start.getDate() + 1); start.setHours(9, 0, 0, 0);
      setEdit({ title: params.get('title') || 'Atendimento', lead_id: params.get('lead'), customer_id: params.get('customer') || '', starts_at: toLocalInput(start), ends_at: toLocalInput(new Date(start.getTime() + 3600e3)), status: 'scheduled' });
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const calEvents = useMemo(() => (events || []).map((e) => ({ ...e, start: new Date(e.starts_at), end: new Date(e.ends_at) })), [events]);
  if (!events) return <Spinner />;

  const openNew = (slot) => {
    const start = slot?.start || (() => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d; })();
    const end = slot?.end && slot.end - start > 15 * 60000 ? slot.end : new Date(start.getTime() + 3600e3);
    setEdit({ title: '', starts_at: toLocalInput(start), ends_at: toLocalInput(end), status: 'scheduled', customer_id: '', service_id: '', price: '', location: '', notes: '' });
  };
  const openEdit = (e) => setEdit({ ...e, starts_at: toLocalInput(e.starts_at), ends_at: toLocalInput(e.ends_at), price: e.price_cents ? e.price_cents / 100 : '', customer_id: e.customer_id || '', service_id: e.service_id || '' });

  const todayCount = events.filter((e) => new Date(e.starts_at).toDateString() === new Date().toDateString() && e.status !== 'canceled').length;

  return (
    <>
      <PageHead title="Agenda" subtitle={`${todayCount} atendimento(s) hoje`}>
        <button className="btn btn-primary" onClick={() => openNew()}><Plus size={16} /> Novo agendamento</button>
      </PageHead>
      <div className="card card-pad" style={{ height: 720 }}>
        <BigCalendar
          localizer={localizer} culture="pt-BR" messages={messages} events={calEvents} view={view} onView={setView}
          views={['month', 'week', 'day', 'agenda']} selectable step={30} timeslots={2} min={new Date(0, 0, 0, 6)} max={new Date(0, 0, 0, 22)}
          onSelectSlot={openNew} onSelectEvent={openEdit}
          eventPropGetter={(e) => ({ style: { background: APPT_STATUS[e.status]?.color, opacity: e.status === 'canceled' ? 0.5 : 1 } })}
          formats={{ timeGutterFormat: 'HH:mm', eventTimeRangeFormat: ({ start, end }) => `${format(start, 'HH:mm')}–${format(end, 'HH:mm')}` }}
        />
      </div>
      <div className="row wrap mt-2 small">{Object.entries(APPT_STATUS).map(([k, s]) => <span key={k} className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: s.color }} />{s.label}</span>)}</div>
      {edit && <ApptModal appt={edit} customers={customers} services={services} onClose={() => setEdit(null)} onSaved={(w) => { setEdit(null); load(); toast(w || 'Agenda atualizada', w ? 'error' : 'success'); }} />}
    </>
  );
}

function ApptModal({ appt, customers, services, onClose, onSaved }) {
  const toast = useToast();
  const [confirm, confirmNode] = useConfirm();
  const [f, setF] = useState(appt);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const customer = customers.find((c) => c.id === f.customer_id);

  const pickService = (id) => {
    const s = services.find((x) => x.id === id);
    const next = { ...f, service_id: id };
    if (s) {
      if (!f.title) next.title = s.name + (customer ? ` — ${customer.name.split(' ')[0]}` : '');
      if (s.price_cents && !f.price) next.price = s.price_cents / 100;
      if (s.duration_min) next.ends_at = toLocalInput(new Date(new Date(f.starts_at).getTime() + s.duration_min * 60000));
    }
    setF(next);
  };

  const save = async (e) => {
    e.preventDefault();
    const body = {
      title: f.title, starts_at: new Date(f.starts_at).toISOString(), ends_at: new Date(f.ends_at).toISOString(), status: f.status,
      customer_id: f.customer_id || null, service_id: f.service_id || null, lead_id: f.lead_id || null,
      price: f.price === '' || f.price == null ? null : Number(String(f.price).replace(',', '.')), location: f.location || '', notes: f.notes || '',
    };
    try { const r = appt.id ? await api.put(`/pro/appointments/${appt.id}`, body) : await api.post('/pro/appointments', body); onSaved(r.warning); }
    catch (err) { toast(err.message, 'error'); }
  };
  const remove = async () => {
    if (!(await confirm('Excluir este agendamento?', { okLabel: 'Excluir' }))) return;
    await api.del(`/pro/appointments/${appt.id}`); onSaved();
  };

  return (
    <Modal title={appt.id ? 'Editar agendamento' : 'Novo agendamento'} onClose={onClose} footer={<>
      {appt.id && <button className="btn btn-ghost" style={{ marginRight: 'auto', color: 'var(--danger)' }} onClick={remove}><Trash2 size={16} /> Excluir</button>}
      <button className="btn btn-outline" onClick={onClose}>Cancelar</button>
      <button className="btn btn-primary" form="appt-form">Salvar</button>
    </>}>
      <form id="appt-form" className="form-grid" onSubmit={save}>
        <Field label="Cliente">
          <select className="select" value={f.customer_id} onChange={set('customer_id')}>
            <option value="">— Sem cliente —</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Serviço">
          <select className="select" value={f.service_id || ''} onChange={(e) => pickService(e.target.value)}>
            <option value="">—</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Título *" className="span-2"><input className="input" value={f.title} onChange={set('title')} required /></Field>
        <Field label="Início *"><input className="input" type="datetime-local" value={f.starts_at} onChange={set('starts_at')} required /></Field>
        <Field label="Término *"><input className="input" type="datetime-local" value={f.ends_at} onChange={set('ends_at')} required /></Field>
        <Field label="Status">
          <select className="select" value={f.status} onChange={set('status')}>{Object.entries(APPT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
        </Field>
        <Field label="Valor (R$)"><input className="input" inputMode="decimal" value={f.price ?? ''} onChange={set('price')} /></Field>
        <Field label="Local" className="span-2"><input className="input" value={f.location || ''} onChange={set('location')} placeholder="Endereço do atendimento (se a domicílio)" /></Field>
        <Field label="Observações" className="span-2"><textarea className="textarea" style={{ minHeight: 70 }} value={f.notes || ''} onChange={set('notes')} /></Field>
        {customer?.phone && (
          <div className="span-2">
            <a className="btn btn-whatsapp btn-sm" target="_blank" rel="noreferrer"
              href={whatsappLink(customer.phone, `Olá ${customer.name.split(' ')[0]}! Confirmando seu horário: ${f.title} em ${dateTime(new Date(f.starts_at).toISOString())}. Posso confirmar?`)}>
              <MessageCircle size={14} /> Enviar confirmação no WhatsApp
            </a>
          </div>
        )}
      </form>
      {confirmNode}
    </Modal>
  );
}
