import { useParams, Link } from 'react-router-dom';
import { MapPin, MessageCircle, Star, CheckCircle, ArrowLeft } from 'lucide-react';
import { professionals, testimonialsMock } from '../mockData';
import StarRating from '../components/StarRating';
import './Profile.css';

export default function Profile() {
    const { id } = useParams();
    const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
    const mockProf = professionals.find(p => p.id === id);
    const localProf = localPros.find(p => p.id === id);
    const prof = localProf || mockProf;

    if (!prof) {
        return (
            <div className="container" style={{ padding: '80px 0', textAlign: 'center' }}>
                <h2>Profissional não encontrado</h2>
                <Link to="/profissionais" className="btn btn-primary mt-4">Voltar para a lista</Link>
            </div>
        );
    }
    const localReviews = JSON.parse(localStorage.getItem('vitrineReviews') || '[]');
    const approvedLocalReviews = localReviews.filter(r => r.profId === id && r.status === 'approved');
    const testimonials = [...testimonialsMock.filter(t => t.profId === id), ...approvedLocalReviews];

    return (
        <div className="profile-page">
            {/* Cover */}
            <div className="profile-cover" style={{ backgroundImage: `url(${prof.cover})` }}>
                <div className="cover-overlay"></div>
                <div className="container">
                    <Link to="/profissionais" className="back-link">
                        <ArrowLeft size={20} />
                        Voltar
                    </Link>
                </div>
            </div>

            {/* Header Info */}
            <div className="container profile-container">
                <div className="profile-header">
                    <img src={prof.avatar} alt={prof.name} className="profile-avatar" />
                    <div className="profile-title-area">
                        <h1>{prof.name}</h1>
                        <p className="profile-category">{prof.category}</p>
                        <div className="profile-meta">
                            <span className="meta-item"><MapPin size={16} /> {prof.neighborhood}</span>
                            <span className="meta-item ml-4">
                                <StarRating rating={prof.rating} count={prof.reviewsCount} />
                            </span>
                        </div>
                    </div>
                    <div className="profile-actions">
                        <button className="btn btn-primary btn-lg" onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}>
                            Solicitar Orçamento
                        </button>
                    </div>
                </div>

                <div className="profile-content-grid">
                    {/* Main Column */}
                    <div className="main-col">
                        <section className="profile-section">
                            <h2>Sobre Mim</h2>
                            <p className="description-text">{prof.description}</p>
                        </section>

                        <section className="profile-section">
                            <h2>Galeria de Fotos</h2>
                            {prof.gallery && prof.gallery.length > 0 ? (
                                <div className="gallery-grid">
                                    {prof.gallery.map((img, idx) => (
                                        <img key={idx} src={img} alt={`Trabalho ${idx + 1}`} className="gallery-img" />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-muted">Este profissional ainda não adicionou fotos ao portfólio.</p>
                            )}
                        </section>

                        <section className="profile-section">
                            <div className="section-header-flex">
                                <h2>Avaliações de Clientes</h2>
                                <div className="general-rating">
                                    <span className="big-rating">{prof.rating.toFixed(1)}</span>
                                    <div className="rating-stars-col">
                                        <StarRating rating={prof.rating} />
                                        <span className="text-muted text-sm">{prof.reviewsCount} avaliações</span>
                                    </div>
                                </div>
                            </div>

                            <div className="testimonials-list">
                                {testimonials.length > 0 ? (
                                    testimonials.map(t => (
                                        <div key={t.id} className="testimonial-card">
                                            <div className="testimonial-header">
                                                <img src={t.avatar} alt={t.clientName} className="testimonial-avatar" />
                                                <div>
                                                    <h4>{t.clientName}</h4>
                                                    <span className="testimonial-date">{t.date}</span>
                                                </div>
                                                <div className="testimonial-stars"><StarRating rating={t.rating} /></div>
                                            </div>
                                            <p className="testimonial-text">"{t.comment}"</p>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-muted">Sem avaliações no momento.</p>
                                )}
                            </div>
                        </section>
                    </div>

                    {/* Sidebar */}
                    <div className="sidebar-col">
                        <div className="services-card">
                            <h3>Serviços Oferecidos</h3>
                            <ul className="services-list">
                                {prof.services.map((svc, idx) => (
                                    <li key={idx} className="service-item">
                                        <div className="service-name">
                                            <CheckCircle size={16} className="text-primary" />
                                            {svc.name}
                                        </div>
                                        <div className="service-price">{svc.price}</div>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="quote-card mt-6" id="quote-form">
                            <h3>Solicitar Orçamento</h3>
                            <p className="text-muted mb-4 text-sm">Preencha os dados abaixo e entraremos em contato via WhatsApp.</p>

                            <form className="quote-form" onSubmit={(e) => {
                                e.preventDefault();

                                const newQuote = {
                                    id: Date.now().toString(),
                                    profId: prof.id,
                                    clientName: e.target.clientName.value,
                                    whatsapp: e.target.whatsapp.value,
                                    service: e.target.service.value,
                                    date: e.target.date.value,
                                    details: e.target.details.value,
                                    status: 'pending'
                                };

                                const allQuotes = JSON.parse(localStorage.getItem('vitrineQuotes') || '[]');
                                localStorage.setItem('vitrineQuotes', JSON.stringify([...allQuotes, newQuote]));

                                // Generate WhatsApp link
                                const phone = (prof.whatsapp || '').replace(/\D/g, ''); // Ensure only numbers
                                const text = `Olá ${prof.name}, vi seu perfil no Vitrine Araçatuba! Gostaria de solicitar um orçamento para:\n\n*Serviço:* ${newQuote.service}\n*Data desejada:* ${new Date(newQuote.date).toLocaleDateString()}\n*Detalhes:* ${newQuote.details || 'Nenhum'}\n\nMeu nome é ${newQuote.clientName}, aguardo seu retorno!`;
                                const waLink = `https://wa.me/55${phone}?text=${encodeURIComponent(text)}`;

                                alert('Pedido registrado na plataforma! Você será redirecionado para o WhatsApp do profissional para enviar a mensagem.');
                                window.open(waLink, '_blank');

                                e.target.reset();
                            }}>
                                <input name="clientName" type="text" placeholder="Seu Nome" required className="form-input" />
                                <input name="whatsapp" type="tel" placeholder="Seu WhatsApp" required className="form-input" />
                                <select name="service" className="form-input" required>
                                    <option value="">Selecione o serviço</option>
                                    {prof.services.map((svc, idx) => (
                                        <option key={idx} value={svc.name}>{svc.name}</option>
                                    ))}
                                </select>
                                <input name="date" type="date" className="form-input" required />
                                <textarea name="details" placeholder="Mais detalhes (Opcional)" className="form-input form-textarea"></textarea>

                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', margin: '12px 0' }}>
                                    <input type="checkbox" id="quote-consent" required style={{ marginTop: '4px' }} />
                                    <label htmlFor="quote-consent" className="text-sm text-muted" style={{ lineHeight: '1.4' }}>
                                        Autorizo o envio dos meus dados informados acima para este profissional com a finalidade exclusiva de retornar o orçamento.
                                    </label>
                                </div>

                                <button type="submit" className="btn btn-primary w-full">Enviar Pedido</button>
                            </form>
                        </div>

                        <div className="quote-card mt-6">
                            <h3>Deixar uma Avaliação</h3>
                            <p className="text-muted mb-4 text-sm">Sua opinião é muito importante! Avalie os serviços deste profissional.</p>

                            <form className="quote-form" onSubmit={(e) => {
                                e.preventDefault();
                                const newReview = {
                                    id: 'rev_' + Date.now().toString(),
                                    profId: prof.id,
                                    clientName: e.target.reviewerName.value,
                                    rating: parseInt(e.target.reviewRating.value, 10),
                                    comment: e.target.reviewComment.value,
                                    date: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }),
                                    status: 'pending',
                                    avatar: `https://i.pravatar.cc/150?u=${Date.now()}`
                                };
                                const allReviews = JSON.parse(localStorage.getItem('vitrineReviews') || '[]');
                                localStorage.setItem('vitrineReviews', JSON.stringify([...allReviews, newReview]));
                                alert('Obrigado pela sua avaliação! Ela será enviada para aprovação do profissional.');
                                e.target.reset();
                            }}>
                                <input name="reviewerName" type="text" placeholder="Seu Nome" required className="form-input" />
                                <select name="reviewRating" className="form-input" required>
                                    <option value="5">5 Estrelas - Excelente</option>
                                    <option value="4">4 Estrelas - Muito Bom</option>
                                    <option value="3">3 Estrelas - Bom</option>
                                    <option value="2">2 Estrelas - Regular</option>
                                    <option value="1">1 Estrela - Ruim</option>
                                </select>
                                <textarea name="reviewComment" placeholder="Escreva seu comentário..." required className="form-input form-textarea"></textarea>

                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', margin: '12px 0' }}>
                                    <input type="checkbox" id="review-consent" required style={{ marginTop: '4px' }} />
                                    <label htmlFor="review-consent" className="text-sm text-muted" style={{ lineHeight: '1.4' }}>
                                        Concordo que minha avaliação e nome associado sejam publicados publicamente na vitrine deste profissional.
                                    </label>
                                </div>

                                <button type="submit" className="btn btn-primary w-full" style={{ backgroundColor: 'var(--secondary)' }}>Enviar Avaliação</button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
