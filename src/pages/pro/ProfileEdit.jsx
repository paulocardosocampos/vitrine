import { useEffect, useState } from 'react';
import { Camera, Save, QrCode, MapPin, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth, useMeta } from '../../lib/auth';
import { maskPhone } from '../../lib/format';
import { Avatar, Field, Spinner, useToast } from '../../components/ui';
import { PageHead } from '../../layouts/PanelLayout';
import './panel.css';

const DAYS = [['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'], ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo']];

export default function ProfileEdit() {
  const meta = useMeta();
  const { refresh } = useAuth();
  const toast = useToast();
  const [p, setP] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get('/pro/profile').then((d) => setP({ ...d, whatsapp: maskPhone(d.whatsapp || ''), business_hours: d.business_hours || {}, mp_access_token: '' })); }, []);
  if (!p) return <Spinner />;

  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : k === 'whatsapp' ? maskPhone(e.target.value) : e.target.value });

  const upload = async (kind, file) => {
    if (!file) return;
    try { const r = await api.upload(`/pro/profile/${kind}`, file); setP((x) => ({ ...x, [`${kind}_url`]: r.url })); toast('Imagem atualizada'); refresh(); }
    catch (err) { toast(err.message, 'error'); }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setErrors({});
    try {
      const body = {
        display_name: p.display_name, headline: p.headline || '', bio: p.bio || '', category_id: p.category_id, city_id: p.city_id, neighborhood_id: p.neighborhood_id || null, service_city_ids: p.service_city_ids,
        whatsapp: p.whatsapp, instagram: p.instagram || '', website: p.website || '', document: p.document || '', pix_key: p.pix_key || '',
        attends_at_home: !!p.attends_at_home, attends_at_place: !!p.attends_at_place, business_hours: p.business_hours,
        ...(p.mp_access_token ? { mp_access_token: p.mp_access_token } : {}),
      };
      await api.patch('/pro/profile', body);
      await refresh();
      toast(p.status === 'rejected' ? 'Perfil enviado para nova análise!' : 'Perfil salvo com sucesso');
    } catch (err) { setErrors(err.fields); toast(err.message, 'error'); }
    setSaving(false);
  };

  return (
    <form onSubmit={save}>
      <PageHead title="Meu perfil" subtitle="Essas informações aparecem na sua vitrine pública">
        <button className="btn btn-primary" disabled={saving}><Save size={16} /> {saving ? 'Salvando…' : 'Salvar alterações'}</button>
      </PageHead>

      <div className="stack-lg" style={{ maxWidth: 900 }}>
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="media-edit">
            <div className="media-cover" style={{ backgroundImage: p.cover_url ? `url(${p.cover_url})` : undefined }} />
            <label className="media-btn" style={{ right: 16, top: 16 }}><Camera size={14} /> Alterar capa<input type="file" accept="image/*" hidden onChange={(e) => upload('cover', e.target.files[0])} /></label>
          </div>
          <div className="card-body row" style={{ marginTop: -56, alignItems: 'flex-end' }}>
            <div style={{ position: 'relative' }}>
              <div style={{ border: '4px solid #fff', borderRadius: '50%' }}><Avatar src={p.avatar_url} name={p.display_name} size={104} /></div>
              <label className="media-btn" style={{ bottom: 0, right: -8, padding: 8 }} aria-label="Alterar foto"><Camera size={14} /><input type="file" accept="image/*" hidden onChange={(e) => upload('avatar', e.target.files[0])} /></label>
            </div>
            <p className="small muted">Use uma foto nítida do seu rosto ou logotipo. JPG, PNG ou WEBP até 5 MB.</p>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Informações principais</span></div>
          <div className="card-body form-grid">
            <Field label="Nome da vitrine *" error={errors.display_name}><input className="input" value={p.display_name} onChange={set('display_name')} required /></Field>
            <Field label="Categoria *">
              <select className="select" value={p.category_id || ''} onChange={(e) => setP({ ...p, category_id: Number(e.target.value) })}>
                {meta?.categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Título de destaque" className="span-2" hint="Uma frase que resume seu trabalho. Ex.: “Unhas em gel com acabamento impecável”" error={errors.headline}>
              <input className="input" value={p.headline || ''} onChange={set('headline')} maxLength={120} />
            </Field>
            <Field label="Sobre você e seu trabalho" className="span-2" hint={`${(p.bio || '').length}/2000 — conte experiência, diferenciais, materiais e formas de pagamento.`} error={errors.bio}>
              <textarea className="textarea" rows={6} value={p.bio || ''} onChange={set('bio')} maxLength={2000} />
            </Field>
            <div className="field span-2"><label>Forma de atendimento</label>
              <div className="row wrap" style={{ height: 44 }}>
                <label className="switch"><input type="checkbox" checked={!!p.attends_at_place} onChange={set('attends_at_place')} /> No local</label>
                <label className="switch"><input type="checkbox" checked={!!p.attends_at_home} onChange={set('attends_at_home')} /> A domicílio</label>
              </div>
            </div>
          </div>
        </div>

        <ServiceArea p={p} setP={setP} errors={errors} />

        <div className="card">
          <div className="card-header"><span className="card-title">Contato e redes</span></div>
          <div className="card-body form-grid">
            <Field label="WhatsApp *" error={errors.whatsapp}><input className="input" value={p.whatsapp} onChange={set('whatsapp')} required /></Field>
            <Field label="Instagram" error={errors.instagram}><input className="input" value={p.instagram || ''} onChange={set('instagram')} placeholder="@seuperfil" /></Field>
            <Field label="Site" className="span-2" error={errors.website}><input className="input" value={p.website || ''} onChange={set('website')} placeholder="https://" /></Field>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Horário de atendimento</span></div>
          <div className="card-body form-grid">
            {DAYS.map(([k, l]) => (
              <Field key={k} label={l}><input className="input" value={p.business_hours[k] || ''} placeholder="Ex.: 09:00–18:00 ou Fechado" onChange={(e) => setP({ ...p, business_hours: { ...p.business_hours, [k]: e.target.value } })} /></Field>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title row"><QrCode size={18} /> Recebimentos e dados fiscais</span><span className="badge">Privado</span></div>
          <div className="card-body form-grid">
            <Field label="Chave PIX" hint="Usada para gerar QR Codes nos links de pagamento." error={errors.pix_key}><input className="input" value={p.pix_key || ''} onChange={set('pix_key')} placeholder="CPF, e-mail, telefone ou chave aleatória" /></Field>
            <Field label="CPF ou CNPJ" hint="Aparece nos recibos emitidos." error={errors.document}><input className="input" value={p.document || ''} onChange={set('document')} /></Field>
            <Field label="Access Token do Mercado Pago (opcional)" className="span-2" hint={p.has_mp_token ? 'Token configurado ✓ — preencha só para substituir.' : 'Permite oferecer pagamento com cartão nos seus links. Encontre em mercadopago.com.br › Seu negócio › Credenciais.'}>
              <input className="input" type="password" value={p.mp_access_token} onChange={set('mp_access_token')} placeholder={p.has_mp_token ? '••••••••••••' : 'APP_USR-…'} autoComplete="off" />
            </Field>
          </div>
        </div>
        <div><button className="btn btn-primary btn-lg" disabled={saving}><Save size={18} /> Salvar alterações</button></div>
      </div>
    </form>
  );
}

/** Cidade-base + área de atendimento (cidades vizinhas da mesma região), limitada pelo plano. */
function ServiceArea({ p, setP, errors }) {
  const cities = p.region_cities || [];
  const nbs = (p.region_neighborhoods || []).filter((n) => n.city_id === p.city_id);
  const others = cities.filter((c) => c.id !== p.city_id);
  const maxExtra = Math.max(0, (p.max_service_cities || 1) - 1);
  const chosen = p.service_city_ids || [];
  const allRegion = maxExtra >= others.length;
  const toggle = (id) => setP({ ...p, service_city_ids: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id] });
  const setCity = (e) => {
    const id = Number(e.target.value);
    setP({ ...p, city_id: id, neighborhood_id: null, service_city_ids: chosen.filter((x) => x !== id) });
  };
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title row"><MapPin size={18} /> Onde você atende</span>
        {others.length > 0 && <span className="badge badge-info">{maxExtra === 0 ? 'Só sua cidade' : allRegion ? 'Região inteira liberada' : `Até ${maxExtra} cidades vizinhas`}</span>}
      </div>
      <div className="card-body stack">
        <div className="form-grid">
          <Field label="Sua cidade (base) *" error={errors.city_id}>
            <select className="select" value={p.city_id || ''} onChange={setCity}>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Bairro" error={errors.neighborhood_id}>
            <select className="select" value={p.neighborhood_id || ''} onChange={(e) => setP({ ...p, neighborhood_id: e.target.value ? Number(e.target.value) : null })} disabled={!nbs.length}>
              <option value="">{nbs.length ? 'Não informar' : 'Não se aplica'}</option>
              {nbs.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
            </select>
          </Field>
        </div>
        {others.length > 0 && (
          <div className="field">
            <label>Também atendo em</label>
            <p className="field-hint" style={{ marginTop: -2 }}>Você aparece nas buscas dessas cidades. {maxExtra > 0 && !allRegion && `Selecionadas: ${chosen.length} de ${maxExtra}.`}</p>
            <div className="city-checks">
              {others.map((c) => {
                const on = chosen.includes(c.id);
                const locked = !on && chosen.length >= maxExtra;
                return (
                  <label key={c.id} className={`checkbox city-check ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
                    <input type="checkbox" checked={on} disabled={locked} onChange={() => toggle(c.id)} />
                    <span>{c.name}</span>{locked && <Lock size={13} />}
                  </label>
                );
              })}
            </div>
            {errors.service_city_ids && <span className="field-error">{errors.service_city_ids}</span>}
            {chosen.length >= maxExtra && !allRegion && (
              <div className="alert alert-info mt-1">
                <span>{maxExtra === 0 ? 'No plano Grátis sua vitrine aparece só na sua cidade.' : 'Você atingiu o limite de cidades do seu plano.'} Com o Premium você aparece em toda a região. <Link to="/painel/assinatura" className="bold text-primary">Ver planos</Link></span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
