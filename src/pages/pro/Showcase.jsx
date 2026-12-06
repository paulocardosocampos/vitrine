import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, ListChecks, ImagePlus, Star, Flag, MessageSquareReply } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { servicePrice, date } from '../../lib/format';
import { Empty, Field, Modal, Spinner, Stars, useConfirm, useFetch, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import './panel.css';

function UpgradeHint({ message }) {
  return <div className="alert alert-info mb-2"><span className="grow">{message}</span><Link to="/painel/assinatura" className="btn btn-primary btn-sm">Ver planos</Link></div>;
}

// ---------------- Serviços ----------------
export function Services() {
  const { plan } = useAuth();
  const toast = useToast();
  const [confirm, confirmNode] = useConfirm();
  const { data, loading, reload } = useFetch(() => api.get('/pro/services'), []);
  const [edit, setEdit] = useState(null);
  if (loading) return <Spinner />;
  const max = plan?.features?.maxServices ?? 5;

  const remove = async (s) => {
    if (!(await confirm(`Excluir o serviço “${s.name}”?`, { okLabel: 'Excluir' }))) return;
    await api.del(`/pro/services/${s.id}`); toast('Serviço excluído'); reload();
  };

  return (
    <>
      <PageHead title="Serviços e preços" subtitle={`${data.length} de ${max} serviços usados no seu plano`}>
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', description: '', price: '', price_type: 'fixed', duration_min: '', active: true })} disabled={data.length >= max}><Plus size={16} /> Novo serviço</button>
      </PageHead>
      {data.length >= max && <UpgradeHint message={`Você atingiu o limite de ${max} serviços do plano ${plan.name}.`} />}
      <div className="card">
        {!data.length ? (
          <Empty icon={ListChecks} title="Cadastre seus serviços" action={<button className="btn btn-primary" onClick={() => setEdit({ name: '', price_type: 'fixed', active: true })}><Plus size={16} /> Adicionar serviço</button>}>
            Perfis com preços claros recebem até 3x mais pedidos de orçamento.
          </Empty>
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Serviço</th><th>Preço</th><th>Duração</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong>{s.description && <div className="xs muted">{s.description}</div>}</td>
                  <td>{servicePrice(s)}</td>
                  <td className="muted">{s.duration_min ? `${s.duration_min} min` : '—'}</td>
                  <td>{s.active ? <span className="badge badge-success">Visível</span> : <span className="badge">Oculto</span>}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button className="icon-btn" onClick={() => setEdit({ ...s, price: s.price_cents != null ? s.price_cents / 100 : '' })} aria-label="Editar"><Pencil size={16} /></button>
                    <button className="icon-btn danger" onClick={() => remove(s)} aria-label="Excluir"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
      {edit && <ServiceModal s={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {confirmNode}
    </>
  );
}

function ServiceModal({ s, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ ...s, description: s.description || '', duration_min: s.duration_min || '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const body = { name: f.name, description: f.description, price_type: f.price_type, price: f.price_type === 'quote' || f.price === '' ? null : Number(String(f.price).replace(',', '.')), duration_min: f.duration_min ? Number(f.duration_min) : null, active: f.active };
    try { s.id ? await api.put(`/pro/services/${s.id}`, body) : await api.post('/pro/services', body); toast('Serviço salvo'); onSaved(); }
    catch (err) { setErrors(err.fields); if (!Object.keys(err.fields).length) toast(err.message, 'error'); }
  };
  return (
    <Modal title={s.id ? 'Editar serviço' : 'Novo serviço'} onClose={onClose} footer={<><button className="btn btn-outline" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="svc-form">Salvar</button></>}>
      <form id="svc-form" className="form-grid" onSubmit={save}>
        <Field label="Nome do serviço *" className="span-2" error={errors.name}><input className="input" value={f.name} onChange={set('name')} required autoFocus /></Field>
        <Field label="Descrição" className="span-2"><input className="input" value={f.description} onChange={set('description')} maxLength={300} placeholder="O que está incluso?" /></Field>
        <Field label="Tipo de preço">
          <select className="select" value={f.price_type} onChange={set('price_type')}>
            <option value="fixed">Preço fixo</option><option value="from">A partir de</option><option value="quote">Sob orçamento</option>
          </select>
        </Field>
        <Field label="Valor (R$)" error={errors.price}><input className="input" inputMode="decimal" value={f.price} onChange={set('price')} disabled={f.price_type === 'quote'} placeholder="0,00" /></Field>
        <Field label="Duração (minutos)" hint="Usada para sugerir o horário de término na agenda."><input className="input" type="number" min="0" value={f.duration_min} onChange={set('duration_min')} /></Field>
        <div className="field"><label>Visibilidade</label><label className="switch" style={{ height: 44 }}><input type="checkbox" checked={f.active} onChange={set('active')} /> Mostrar na vitrine</label></div>
      </form>
    </Modal>
  );
}

// ---------------- Galeria ----------------
export function Gallery() {
  const { plan } = useAuth();
  const toast = useToast();
  const [confirm, confirmNode] = useConfirm();
  const { data, loading, reload } = useFetch(() => api.get('/pro/gallery'), []);
  const [uploading, setUploading] = useState(false);
  if (loading) return <Spinner />;
  const max = plan?.features?.maxPhotos ?? 3;

  const upload = async (files) => {
    setUploading(true);
    for (const file of Array.from(files).slice(0, max - data.length)) {
      try { await api.upload('/pro/gallery', file); } catch (err) { toast(err.message, 'error'); break; }
    }
    setUploading(false); reload();
  };
  const remove = async (g) => {
    if (!(await confirm('Remover esta foto da galeria?', { okLabel: 'Remover' }))) return;
    await api.del(`/pro/gallery/${g.id}`); reload();
  };

  return (
    <>
      <PageHead title="Galeria de fotos" subtitle={`${data.length} de ${max} fotos · mostre seus melhores trabalhos`} />
      {data.length >= max && <UpgradeHint message={`Limite de ${max} fotos do plano ${plan.name} atingido. Faça upgrade para mostrar mais trabalhos.`} />}
      <div className="card card-pad">
        <div className="gm-grid">
          {data.map((g) => (
            <div key={g.id} className="gm-item"><img src={g.url} alt="" loading="lazy" /><button className="icon-btn danger" onClick={() => remove(g)} aria-label="Remover"><Trash2 size={16} /></button></div>
          ))}
          {data.length < max && (
            <label className="gm-add">
              {uploading ? <div className="spinner" /> : <><ImagePlus size={28} /> Adicionar fotos<span className="xs">JPG, PNG ou WEBP · até 5 MB</span></>}
              <input type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} disabled={uploading} />
            </label>
          )}
        </div>
      </div>
      {confirmNode}
    </>
  );
}

// ---------------- Avaliações ----------------
export function ProReviews() {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => api.get('/pro/reviews'), []);
  const [reply, setReply] = useState(null);
  const [report, setReport] = useState(null);
  if (loading) return <Spinner />;
  const visible = data.filter((r) => r.status !== 'removed');
  const avg = visible.length ? visible.reduce((a, r) => a + r.rating, 0) / visible.length : 0;

  const sendReply = async () => { await api.post(`/pro/reviews/${reply.id}/reply`, { reply: reply.text }); setReply(null); toast('Resposta publicada'); reload(); };
  const sendReport = async () => {
    try { await api.post(`/pro/reviews/${report.id}/report`, { reason: report.text }); setReport(null); toast('Denúncia enviada para a moderação'); reload(); }
    catch (err) { toast(err.fields?.reason || err.message, 'error'); }
  };

  return (
    <>
      <PageHead title="Avaliações" subtitle={visible.length ? `Nota média ${avg.toFixed(1)} em ${visible.length} avaliações` : 'O que seus clientes dizem'} />
      <div className="alert alert-info mb-2">Para garantir a confiança do marketplace, avaliações são publicadas automaticamente. Você pode responder publicamente ou denunciar avaliações falsas/ofensivas para a moderação.</div>
      <div className="card card-pad">
        {!data.length ? <Empty icon={Star} title="Nenhuma avaliação ainda">Peça aos seus clientes satisfeitos que avaliem seu perfil. Cada avaliação aumenta sua visibilidade.</Empty> : data.map((r) => (
          <div key={r.id} className="list-row" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6, padding: '18px 0' }}>
            <div className="row-between" style={{ width: '100%' }}>
              <div className="row"><strong>{r.author_name}</strong><Stars value={r.rating} size={14} /><span className="xs muted">{date(r.created_at)}</span></div>
              <div className="row">
                {r.status === 'reported' && <span className="badge badge-warning">Em análise</span>}
                {r.status === 'removed' && <span className="badge badge-danger">Removida</span>}
              </div>
            </div>
            <p>{r.comment}</p>
            {r.reply && <div className="small" style={{ background: 'var(--bg)', padding: '8px 12px', borderRadius: 8, width: '100%' }}><strong>Sua resposta:</strong> {r.reply}</div>}
            <div className="row">
              <button className="btn btn-ghost btn-sm" onClick={() => setReply({ id: r.id, text: r.reply || '' })}><MessageSquareReply size={14} /> {r.reply ? 'Editar resposta' : 'Responder'}</button>
              {r.status === 'published' && <button className="btn btn-ghost btn-sm" onClick={() => setReport({ id: r.id, text: '' })}><Flag size={14} /> Denunciar</button>}
            </div>
          </div>
        ))}
      </div>
      {reply && (
        <Modal title="Responder avaliação" onClose={() => setReply(null)} footer={<><button className="btn btn-outline" onClick={() => setReply(null)}>Cancelar</button><button className="btn btn-primary" onClick={sendReply}>Publicar resposta</button></>}>
          <textarea className="textarea" value={reply.text} onChange={(e) => setReply({ ...reply, text: e.target.value })} maxLength={1000} placeholder="Agradeça e, se for o caso, explique com educação." autoFocus />
        </Modal>
      )}
      {report && (
        <Modal title="Denunciar avaliação" onClose={() => setReport(null)} footer={<><button className="btn btn-outline" onClick={() => setReport(null)}>Cancelar</button><button className="btn btn-danger" onClick={sendReport}>Enviar denúncia</button></>}>
          <Field label="Por que esta avaliação viola as regras?" hint="Ex.: nunca atendi esta pessoa, contém ofensas, dados pessoais…">
            <textarea className="textarea" value={report.text} onChange={(e) => setReport({ ...report, text: e.target.value })} maxLength={500} />
          </Field>
        </Modal>
      )}
    </>
  );
}
