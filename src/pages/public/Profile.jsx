import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapPin, Route, BadgeCheck, Heart, MessageCircle, Send, Instagram, Globe, Home, Store, Clock, Share2, Star, Crown } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';
import { servicePrice, whatsappLink, date, maskPhone } from '../../lib/format';
import { Avatar, Stars, Modal, Field, Spinner, Empty, useToast } from '../../components/ui';
import ProfessionalCard from '../../components/ProfessionalCard';
import '../../components/ProfessionalCard.css';
import './public.css';

const DAYS = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado', dom: 'Domingo' };

export default function Profile() {
  const { slug } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [p, setP] = useState(null);
  const [error, setError] = useState(null);
  const [fav, setFav] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const load = () => api.get(`/professionals/${slug}`).then((d) => { setP(d); setFav(d.isFavorite); }).catch(setError);
  useEffect(() => {
    setP(null);
    load();
    api.post(`/professionals/${slug}/track`, { event: 'view' }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => { if (p) document.title = `${p.display_name} — ${p.category}`; return () => { document.title = 'Vitrine'; }; }, [p]);

  if (error) return <div className="container" style={{ padding: '80px 20px' }}><Empty title="Profissional não encontrado" action={<Link to="/buscar" className="btn btn-primary">Buscar profissionais</Link>}>Este perfil pode ter sido removido ou ainda está em análise.</Empty></div>;
  if (!p) return <Spinner />;

  const openWhatsapp = () => {
    api.post(`/professionals/${slug}/track`, { event: 'whatsapp' }).catch(() => {});
    window.open(whatsappLink(p.whatsapp, `Olá ${p.display_name}! Vi seu perfil na Vitrine e gostaria de mais informações.`), '_blank');
  };
  const toggleFav = async () => {
    if (!user) return navigate(`/entrar?next=/p/${slug}`);
    const r = fav ? await api.del(`/me/favorites/${p.id}`) : await api.put(`/me/favorites/${p.id}`);
    setFav(r.favorite);
    toast(r.favorite ? 'Salvo nos favoritos' : 'Removido dos favoritos');
  };
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) navigator.share({ title: p.display_name, url }).catch(() => {});
    else { await navigator.clipboard.writeText(url); toast('Link copiado!'); }
  };
  const total = p.reviews.length;

  return (
    <div style={{ paddingBottom: 80 }}>
      <div className="prof-cover" style={{ backgroundImage: `${p.cover_url ? `url(${p.cover_url}), ` : ""}linear-gradient(135deg, #3b6ef5, #142a6b)` }} />
      <div className="container">
        <div className="prof-head">
          <Avatar src={p.avatar_url} name={p.display_name} size={132} />
          <div className="grow">
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="badge badge-info">{p.category}</span>
              {p.featured ? <span className="badge badge-accent"><Crown size={12} /> Profissional destaque</span> : null}
            </div>
            <h1 className="mt-1">{p.display_name} {(p.verified || p.premium_badge) ? <BadgeCheck size={26} className="text-primary" aria-label="Verificado" /> : null}</h1>
            {p.headline && <p className="muted" style={{ fontSize: '1.05rem' }}>{p.headline}</p>}
            <div className="row wrap mt-1 small" style={{ gap: 16 }}>
              <span className="row" style={{ gap: 6 }}><Stars value={p.rating_avg} size={15} /> <strong>{p.rating_count ? Number(p.rating_avg).toFixed(1) : 'Novo'}</strong> {p.rating_count ? <span className="muted">({p.rating_count} avaliações)</span> : null}</span>
              <span className="row muted" style={{ gap: 4 }}><MapPin size={15} /> {p.neighborhood ? `${p.neighborhood}, ${p.city}` : p.city}</span>
              {p.attends_at_home ? <span className="row muted" style={{ gap: 4 }}><Home size={15} /> Atende a domicílio</span> : null}
              {p.attends_at_place ? <span className="row muted" style={{ gap: 4 }}><Store size={15} /> Atende no local</span> : null}
            </div>
            {p.serviceCities?.length > 0 && (
              <p className="row small mt-1" style={{ gap: 6, alignItems: 'flex-start' }}>
                <Route size={15} className="text-primary" style={{ marginTop: 3, flexShrink: 0 }} />
                <span><strong>Também atende em:</strong> {p.serviceCities.map((c) => c.name).join(', ')}</span>
              </p>
            )}
            {p.homeRegion && <p className="xs muted mt-1">Profissional baseado(a) na região de <a className="text-primary" href={`${p.homeRegion.url}/p/${p.slug}`}>{p.homeRegion.short_name}</a>.</p>}
          </div>
          <div className="row">
            <button className="btn btn-outline" onClick={share}><Share2 size={16} /> Compartilhar</button>
            <button className={`btn btn-outline`} onClick={toggleFav} style={fav ? { color: '#e11d48', borderColor: '#fecdd3' } : undefined}>
              <Heart size={16} fill={fav ? 'currentColor' : 'none'} /> {fav ? 'Salvo' : 'Salvar'}
            </button>
          </div>
        </div>

        <div className="prof-layout">
          <div className="stack-lg">
            {p.bio && (
              <section className="card card-pad">
                <h2 className="card-title mb-1">Sobre</h2>
                <p style={{ whiteSpace: 'pre-line', color: 'var(--ink-2)' }}>{p.bio}</p>
              </section>
            )}

            <section className="card card-pad">
              <h2 className="card-title">Serviços e preços</h2>
              {!p.services.length ? <p className="muted mt-1">Consulte valores diretamente com o profissional.</p> : p.services.map((s) => (
                <div key={s.id} className="svc-row">
                  <div className="grow">
                    <strong>{s.name}</strong>
                    {s.description && <p className="small muted">{s.description}</p>}
                    {s.duration_min ? <p className="xs muted row" style={{ gap: 4 }}><Clock size={12} /> {s.duration_min} min</p> : null}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="bold">{servicePrice(s)}</div>
                    <button className="btn btn-ghost btn-sm text-primary" onClick={() => setQuoteOpen(s.id)}>Solicitar</button>
                  </div>
                </div>
              ))}
            </section>

            {p.gallery.length > 0 && (
              <section className="card card-pad">
                <h2 className="card-title mb-2">Trabalhos realizados</h2>
                <div className="gallery-grid">
                  {p.gallery.map((g) => <img key={g.id} src={g.url} alt={g.caption || 'Trabalho realizado'} loading="lazy" onClick={() => setLightbox(g.url)} onError={(e) => { e.currentTarget.style.display = "none"; }} />)}
                </div>
              </section>
            )}

            <section className="card card-pad" id="avaliacoes">
              <div className="row-between">
                <h2 className="card-title">Avaliações</h2>
                {!p.isOwner && <button className="btn btn-outline btn-sm" onClick={() => user ? setReviewOpen(true) : navigate(`/entrar?next=/p/${slug}`)}><Star size={15} /> {p.myReview ? 'Editar minha avaliação' : 'Avaliar'}</button>}
              </div>
              {total > 0 && (
                <div className="row mt-2 wrap" style={{ gap: 28, alignItems: 'center' }}>
                  <div className="center">
                    <div style={{ fontSize: '2.6rem', fontWeight: 800, lineHeight: 1 }}>{Number(p.rating_avg).toFixed(1)}</div>
                    <Stars value={p.rating_avg} size={14} />
                    <div className="xs muted">{p.rating_count} avaliações</div>
                  </div>
                  <div className="rating-bars grow" style={{ maxWidth: 320 }}>
                    {[5, 4, 3, 2, 1].map((n) => {
                      const c = p.ratingBreakdown.find((r) => r.rating === n)?.n || 0;
                      return <div key={n} className="rating-bar"><span>{n}★</span><div className="rating-bar-track"><div className="rating-bar-fill" style={{ width: `${(c / p.rating_count) * 100}%` }} /></div><span className="muted" style={{ width: 20 }}>{c}</span></div>;
                    })}
                  </div>
                </div>
              )}
              <div className="mt-2">
                {!total ? <p className="muted">Ainda sem avaliações. Seja o primeiro a avaliar!</p> : p.reviews.map((r) => (
                  <div key={r.id} className="review">
                    <div className="row-between">
                      <div className="row"><Avatar name={r.author_name} size={36} /><div><strong>{r.author_name}</strong><div className="xs muted">{date(r.created_at)}</div></div></div>
                      <Stars value={r.rating} size={14} />
                    </div>
                    {r.comment && <p className="mt-1" style={{ color: 'var(--ink-2)' }}>{r.comment}</p>}
                    {r.reply && <div className="review-reply"><strong className="small">Resposta do profissional</strong><p>{r.reply}</p></div>}
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="prof-aside">
            <div className="card card-pad stack">
              <h3>Fale com {p.display_name.split(' ')[0]}</h3>
              <p className="small muted">Peça um orçamento sem compromisso. A resposta costuma vir no mesmo dia.</p>
              <button className="btn btn-primary btn-lg btn-block" onClick={() => setQuoteOpen('')}><Send size={18} /> Pedir orçamento</button>
              {p.whatsapp && <button className="btn btn-whatsapp btn-lg btn-block" onClick={openWhatsapp}><MessageCircle size={18} /> Chamar no WhatsApp</button>}
              <div className="row wrap" style={{ gap: 8 }}>
                {p.instagram && <a className="btn btn-outline btn-sm" href={`https://instagram.com/${p.instagram.replace('@', '')}`} target="_blank" rel="noreferrer"><Instagram size={15} /> Instagram</a>}
                {p.website && <a className="btn btn-outline btn-sm" href={p.website} target="_blank" rel="noreferrer nofollow"><Globe size={15} /> Site</a>}
              </div>
            </div>
            {p.business_hours && (
              <div className="card card-pad">
                <h3 className="mb-1" style={{ fontSize: '1rem' }}>Horário de atendimento</h3>
                {Object.entries(DAYS).map(([k, l]) => p.business_hours[k] ? (
                  <div key={k} className="row-between small" style={{ padding: '4px 0' }}><span className="muted">{l}</span><span>{p.business_hours[k]}</span></div>
                ) : null)}
              </div>
            )}
            <p className="xs muted center">Membro desde {date(p.created_at, { month: 'long', year: 'numeric' })}</p>
          </aside>
        </div>

        {p.similar.length > 0 && (
          <section style={{ marginTop: 56 }}>
            <h2 className="mb-2" style={{ fontSize: '1.4rem' }}>Outros profissionais de {p.category}</h2>
            <div className="pgrid">{p.similar.map((s) => <ProfessionalCard key={s.id} p={s} />)}</div>
          </section>
        )}
      </div>

      <div className="sticky-cta">
        <button className="btn btn-primary" onClick={() => setQuoteOpen('')}><Send size={16} /> Orçamento</button>
        {p.whatsapp && <button className="btn btn-whatsapp" onClick={openWhatsapp}><MessageCircle size={16} /> WhatsApp</button>}
      </div>

      {quoteOpen !== null && <QuoteModal p={p} serviceId={quoteOpen} onClose={() => setQuoteOpen(null)} />}
      {reviewOpen && <ReviewModal p={p} onClose={() => setReviewOpen(false)} onDone={() => { setReviewOpen(false); load(); }} />}
      {lightbox && <div className="lightbox" onClick={() => setLightbox(null)}><img src={lightbox} alt="" /></div>}
    </div>
  );
}

function QuoteModal({ p, serviceId, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone ? maskPhone(user.phone) : '', email: user?.email || '', serviceId, desiredDate: '', message: '', consent: false });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : k === 'phone' ? maskPhone(e.target.value) : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSending(true); setErrors({});
    try {
      await api.post(`/professionals/${p.slug}/leads`, f);
      setDone(true);
    } catch (err) { setErrors(err.fields); if (!Object.keys(err.fields).length) toast(err.message, 'error'); }
    setSending(false);
  };

  if (done) return (
    <Modal title="Pedido enviado!" onClose={onClose} footer={<>
      <button className="btn btn-outline" onClick={onClose}>Fechar</button>
      {p.whatsapp && <a className="btn btn-whatsapp" href={whatsappLink(p.whatsapp, `Olá ${p.display_name}! Acabei de enviar um pedido de orçamento pela Vitrine. ${f.message}`)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Avisar no WhatsApp</a>}
    </>}>
      <p><strong>{p.display_name}</strong> recebeu seu pedido e entrará em contato pelo telefone informado.</p>
      <p className="muted small mt-1">Quer agilizar? Avise também pelo WhatsApp.</p>
      {!user && <div className="alert alert-info mt-2">Crie uma conta grátis para acompanhar seus pedidos e salvar favoritos. <Link to="/cadastro" className="bold">Criar conta</Link></div>}
    </Modal>
  );

  return (
    <Modal title={`Pedir orçamento a ${p.display_name}`} onClose={onClose} footer={<>
      <button className="btn btn-outline" onClick={onClose}>Cancelar</button>
      <button className="btn btn-primary" form="quote-form" disabled={sending}>{sending ? 'Enviando…' : 'Enviar pedido'}</button>
    </>}>
      <form id="quote-form" className="form-grid" onSubmit={submit}>
        <Field label="Seu nome *" error={errors.name}><input className="input" value={f.name} onChange={set('name')} required /></Field>
        <Field label="WhatsApp *" error={errors.phone}><input className="input" value={f.phone} onChange={set('phone')} placeholder="(18) 99999-9999" required /></Field>
        <Field label="Serviço" className="span-2">
          <select className="select" value={f.serviceId} onChange={set('serviceId')}>
            <option value="">Outro / não sei ainda</option>
            {p.services.map((s) => <option key={s.id} value={s.id}>{s.name} — {servicePrice(s)}</option>)}
          </select>
        </Field>
        <Field label="Data desejada" className="span-2"><input className="input" type="date" value={f.desiredDate} onChange={set('desiredDate')} min={new Date().toISOString().slice(0, 10)} /></Field>
        <Field label="Detalhes do pedido" className="span-2" error={errors.message}><textarea className="textarea" value={f.message} onChange={set('message')} placeholder="Descreva o que você precisa, quantidade, local…" maxLength={1000} /></Field>
        <label className="checkbox span-2"><input type="checkbox" checked={f.consent} onChange={set('consent')} required /> Autorizo o compartilhamento dos meus dados de contato com este profissional para retorno do orçamento (LGPD).</label>
        {errors.consent && <span className="field-error span-2">{errors.consent}</span>}
      </form>
    </Modal>
  );
}

function ReviewModal({ p, onClose, onDone }) {
  const toast = useToast();
  const [rating, setRating] = useState(p.myReview?.rating || 5);
  const [comment, setComment] = useState(p.myReview?.comment || '');
  const [err, setErr] = useState('');
  const submit = async () => {
    try { await api.post(`/professionals/${p.slug}/reviews`, { rating, comment }); toast('Obrigado pela avaliação!'); onDone(); }
    catch (e) { setErr(e.fields.comment || e.message); }
  };
  return (
    <Modal title={`Avaliar ${p.display_name}`} onClose={onClose} footer={<>
      <button className="btn btn-outline" onClick={onClose}>Cancelar</button>
      <button className="btn btn-primary" onClick={submit}>Publicar avaliação</button>
    </>}>
      <div className="stack">
        <div className="center"><Stars value={rating} size={34} onChange={setRating} /></div>
        <Field label="Conte como foi sua experiência" error={err}>
          <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Pontualidade, qualidade, atendimento…" />
        </Field>
        <p className="xs muted">Sua avaliação será pública com seu primeiro nome e a inicial do sobrenome. Avaliações falsas ou ofensivas são removidas pela moderação.</p>
      </div>
    </Modal>
  );
}
