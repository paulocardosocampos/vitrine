import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Edit, Image as ImageIcon, Star, MessageSquareDashed, Calendar, Inbox, XCircle } from 'lucide-react';
import { professionals } from '../mockData';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import ptBR from 'date-fns/locale/pt-BR';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './Dashboard.css';

const locales = {
    'pt-BR': ptBR,
};

const localizer = dateFnsLocalizer({
    format,
    parse,
    startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 0 }),
    getDay,
    locales,
});

export default function Dashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('stats');
    const [prof, setProf] = useState(null);
    const [quotes, setQuotes] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [newServiceName, setNewServiceName] = useState('');
    const [newServicePrice, setNewServicePrice] = useState('');
    const fileInputRef = useRef(null);

    useEffect(() => {
        const userId = localStorage.getItem('loggedUserId');
        if (!userId) {
            navigate('/login');
            return;
        }

        const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
        const found = localPros.find(p => p.id === userId) || professionals.find(p => p.id === userId);
        if (found) {
            setProf(found);
        } else {
            navigate('/login');
        }

        // Load quotes for this professional
        const allQuotes = JSON.parse(localStorage.getItem('vitrineQuotes') || '[]');
        setQuotes(allQuotes.filter(q => q.profId === userId));

        // Load reviews for this professional
        const allReviews = JSON.parse(localStorage.getItem('vitrineReviews') || '[]');
        setReviews(allReviews.filter(r => r.profId === userId && r.status !== 'declined'));

    }, [navigate]);

    const updateLocalStorage = (updatedProf) => {
        const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
        const index = localPros.findIndex(p => p.id === updatedProf.id);
        if (index > -1) {
            localPros[index] = updatedProf;
        } else {
            localPros.push(updatedProf);
        }
        localStorage.setItem('localProfessionals', JSON.stringify(localPros));
    };

    const handleAddService = () => {
        if (!newServiceName || !newServicePrice) return;

        const updatedServices = [...(prof.services || []), { name: newServiceName, price: newServicePrice }];
        const updatedProf = { ...prof, services: updatedServices };

        updateLocalStorage(updatedProf);

        setProf(updatedProf);
        setNewServiceName('');
        setNewServicePrice('');
    };

    const handleRemoveService = (indexToRemove) => {
        const updatedServices = prof.services.filter((_, idx) => idx !== indexToRemove);
        const updatedProf = { ...prof, services: updatedServices };

        updateLocalStorage(updatedProf);

        setProf(updatedProf);
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const currentGallery = prof.gallery || [];
        if (currentGallery.length >= 5) {
            alert('Limite máximo de 5 fotos atingido.');
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            const base64String = reader.result;
            const updatedGallery = [...currentGallery, base64String];
            const updatedProf = { ...prof, gallery: updatedGallery };

            updateLocalStorage(updatedProf);
            setProf(updatedProf);
        };
        reader.readAsDataURL(file);
    };

    const handleRemoveImage = (indexToRemove) => {
        const updatedGallery = prof.gallery.filter((_, idx) => idx !== indexToRemove);
        const updatedProf = { ...prof, gallery: updatedGallery };

        updateLocalStorage(updatedProf);
        setProf(updatedProf);
    };

    if (!prof) return null; // or a loading spinner

    const handleQuoteAction = (quoteId, newStatus) => {
        const allQuotes = JSON.parse(localStorage.getItem('vitrineQuotes') || '[]');
        const updated = allQuotes.map(q => q.id === quoteId ? { ...q, status: newStatus } : q);
        localStorage.setItem('vitrineQuotes', JSON.stringify(updated));
        setQuotes(updated.filter(q => q.profId === prof.id));
        setSelectedEvent(null);
    };

    const handleReviewAction = (reviewId, newStatus) => {
        const allReviews = JSON.parse(localStorage.getItem('vitrineReviews') || '[]');
        const updated = allReviews.map(r => r.id === reviewId ? { ...r, status: newStatus } : r);
        localStorage.setItem('vitrineReviews', JSON.stringify(updated));
        setReviews(updated.filter(r => r.profId === prof.id && r.status !== 'declined'));
    };

    const pendingQuotes = quotes.filter(q => q.status === 'pending');
    const approvedQuotes = quotes.filter(q => q.status === 'approved');
    const rejectedQuotes = quotes.filter(q => q.status === 'declined');
    const pendingReviews = reviews.filter(r => r.status === 'pending');
    const approvedReviews = reviews.filter(r => r.status === 'approved');

    const calendarEvents = quotes
        .filter(q => q.status === 'pending' || q.status === 'approved')
        .map(q => {
            const [year, month, day] = q.date.split('-');
            const eventDate = new Date(year, month - 1, day);
            return {
                title: `${q.clientName} - ${q.service}`,
                start: eventDate,
                end: eventDate,
                allDay: true,
                resource: q
            };
        });

    const eventStyleGetter = (event) => {
        let backgroundColor = event.resource.status === 'approved' ? '#166534' : '#eab308'; // Green for approved, Yellow for pending
        return { style: { backgroundColor, color: 'white', borderRadius: '4px', border: 'none', padding: '2px 4px' } };
    };

    return (
        <div className="container dashboard-container">
            <div className="dashboard-header">
                <h1>Painel do Profissional</h1>
                <p className="text-muted">Bem-vindo(a), {prof.name} ({prof.category})</p>
                <button onClick={() => { localStorage.removeItem('loggedUserId'); navigate('/login'); }} className="btn btn-outline" style={{ marginTop: '12px' }}>
                    Sair
                </button>
            </div>

            <div className="dashboard-grid">
                <aside className="dashboard-sidebar">
                    <nav className="dashboard-nav">
                        <button className={`dash-nav-btn ${activeTab === 'stats' ? 'active' : ''}`} onClick={() => setActiveTab('stats')}>
                            <BarChart3 size={18} /> Visão Geral
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
                            <Edit size={18} /> Editar Perfil
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'services' ? 'active' : ''}`} onClick={() => setActiveTab('services')}>
                            <MessageSquareDashed size={18} /> Meus Serviços
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'gallery' ? 'active' : ''}`} onClick={() => setActiveTab('gallery')}>
                            <ImageIcon size={18} /> Galeria de Fotos
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'testimonials' ? 'active' : ''}`} onClick={() => setActiveTab('testimonials')} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Star size={18} /> Recomendações
                            </div>
                            {pendingReviews.length > 0 && (
                                <span style={{ backgroundColor: 'var(--primary)', color: 'white', borderRadius: '12px', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                                    {pendingReviews.length}
                                </span>
                            )}
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'quotes' ? 'active' : ''}`} onClick={() => setActiveTab('quotes')} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Inbox size={18} /> Pedidos de Orçamento
                            </div>
                            {pendingQuotes.length > 0 && (
                                <span style={{ backgroundColor: 'var(--primary)', color: 'white', borderRadius: '12px', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                                    {pendingQuotes.length}
                                </span>
                            )}
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'agenda' ? 'active' : ''}`} onClick={() => setActiveTab('agenda')}>
                            <Calendar size={18} /> Agenda / Trabalhos
                        </button>
                        <button className={`dash-nav-btn ${activeTab === 'rejected' ? 'active' : ''}`} onClick={() => setActiveTab('rejected')}>
                            <XCircle size={18} /> Pedidos Reprovados
                        </button>
                    </nav>
                </aside>

                <main className="dashboard-content">
                    {activeTab === 'stats' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Visão Geral da sua Vitrine</h2>
                            <div className="stats-grid">
                                <div className="stat-box">
                                    <div className="stat-value">345</div>
                                    <div className="stat-label">Visualizações de Perfil (Mês)</div>
                                </div>
                                <div className="stat-box">
                                    <div className="stat-value text-primary">{quotes.length}</div>
                                    <div className="stat-label">Total de Pedidos</div>
                                </div>
                                <div className="stat-box">
                                    <div className="stat-value" style={{ color: 'var(--secondary)' }}>{prof.rating.toFixed(1)}</div>
                                    <div className="stat-label">Avaliação Média</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'profile' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Editar Perfil</h2>
                            <form className="profile-form" onSubmit={(e) => {
                                e.preventDefault();
                                const updatedProf = {
                                    ...prof,
                                    name: e.target.profName.value,
                                    description: e.target.profDesc.value
                                };
                                updateLocalStorage(updatedProf);
                                setProf(updatedProf);
                                alert('Alterações salvas com sucesso!');
                            }}>
                                <div className="form-group">
                                    <label>Nome ou Razão Social</label>
                                    <input name="profName" type="text" defaultValue={prof.name} className="dash-input" required />
                                </div>
                                <div className="form-group">
                                    <label>Descrição Profissional</label>
                                    <textarea name="profDesc" defaultValue={prof.description} className="dash-input" rows="4" required></textarea>
                                </div>
                                <button type="submit" className="btn btn-primary">Salvar Alterações</button>
                            </form>

                            <hr style={{ margin: '40px 0', borderColor: 'var(--border-color)' }} />

                            <div style={{ backgroundColor: '#fef2f2', padding: '24px', borderRadius: 'var(--radius-md)', border: '1px solid #fca5a5' }}>
                                <h3 style={{ color: '#991b1b', marginBottom: '8px', fontSize: '1.25rem' }}>Zona de Perigo: Exclusão Permanente</h3>
                                <p style={{ color: '#7f1d1d', marginBottom: '16px', fontSize: '0.9rem', lineHeight: '1.5' }}>
                                    Conforme a Lei Geral de Proteção de Dados (LGPD), você tem o direito de solicitar a exclusão permanente de todos os seus dados da nossa plataforma. Ao clicar no botão abaixo, sua vitrine, fotos, avaliações e histórico serão apagados irrevogavelmente.
                                </p>
                                <button
                                    onClick={() => {
                                        if (window.confirm('Tem certeza absoluta que deseja excluir sua conta e todos os dados permanentemente? Esta ação não pode ser desfeita.')) {
                                            // Find and remove professional
                                            const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
                                            const updatedPros = localPros.filter(p => p.id !== prof.id);
                                            localStorage.setItem('localProfessionals', JSON.stringify(updatedPros));

                                            // Remove reviews
                                            const allReviews = JSON.parse(localStorage.getItem('vitrineReviews') || '[]');
                                            const updatedReviews = allReviews.filter(r => r.profId !== prof.id);
                                            localStorage.setItem('vitrineReviews', JSON.stringify(updatedReviews));

                                            // Remove quotes
                                            const allQuotes = JSON.parse(localStorage.getItem('vitrineQuotes') || '[]');
                                            const updatedQuotes = allQuotes.filter(q => q.profId !== prof.id);
                                            localStorage.setItem('vitrineQuotes', JSON.stringify(updatedQuotes));

                                            localStorage.removeItem('loggedUserId');
                                            alert('Seus dados foram excluídos com sucesso da plataforma.');
                                            navigate('/');
                                        }
                                    }}
                                    className="btn btn-outline"
                                    style={{ borderColor: '#ef4444', color: '#ef4444' }}
                                >
                                    Excluir Minha Conta e Meus Dados
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'services' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Cadastrar Serviços</h2>
                            <p className="text-muted mb-4">Adicione serviços e valores para os clientes saberem o que você oferece.</p>

                            <div className="new-service-box">
                                <input
                                    type="text"
                                    placeholder="Nome do Serviço"
                                    className="dash-input"
                                    value={newServiceName}
                                    onChange={(e) => setNewServiceName(e.target.value)}
                                />
                                <input
                                    type="text"
                                    placeholder="Preço (ex: R$ 35,00)"
                                    className="dash-input"
                                    value={newServicePrice}
                                    onChange={(e) => setNewServicePrice(e.target.value)}
                                />
                                <button className="btn btn-secondary" onClick={handleAddService}>Adicionar</button>
                            </div>

                            <ul className="service-list-admin" style={{ marginTop: '24px', listStyle: 'none', padding: 0 }}>
                                {prof.services && prof.services.map((s, idx) => (
                                    <li key={idx} style={{ padding: '12px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>{s.name}</span>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <strong className="text-muted">{s.price}</strong>
                                            <button
                                                onClick={() => handleRemoveService(idx)}
                                                className="btn-icon"
                                                title="Remover Serviço"
                                                style={{ padding: '4px', display: 'flex' }}
                                            >
                                                <XCircle size={18} color="#ef4444" />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                                {(!prof.services || prof.services.length === 0) && (
                                    <li style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                        Nenhum serviço cadastrado ainda.
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}

                    {activeTab === 'gallery' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Fotos do Portfólio (Máx 5)</h2>
                            <div
                                className="upload-box"
                                onClick={() => fileInputRef.current?.click()}
                                style={{ cursor: 'pointer', transition: 'background-color 0.2s' }}
                                onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
                                onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                            >
                                <ImageIcon size={32} color="var(--text-muted)" style={{ margin: '0 auto 12px' }} />
                                <p>Clique aqui para enviar uma foto do seu trabalho</p>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    style={{ display: 'none' }}
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginTop: '24px' }}>
                                {prof.gallery && prof.gallery.map((img, idx) => (
                                    <div key={idx} style={{ position: 'relative', width: '100%', aspectRatio: '1' }}>
                                        <img src={img} alt={`Galeria ${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'var(--radius-md)' }} />
                                        <button
                                            onClick={() => handleRemoveImage(idx)}
                                            style={{
                                                position: 'absolute', top: '8px', right: '8px',
                                                backgroundColor: 'rgba(239,68,68,0.9)', color: 'white',
                                                border: 'none', borderRadius: '50%', width: '28px', height: '28px',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                                            }}
                                            title="Remover Foto"
                                        >
                                            <XCircle size={16} />
                                        </button>
                                    </div>
                                ))}
                                {(!prof.gallery || prof.gallery.length === 0) && (
                                    <p className="text-muted" style={{ gridColumn: 'span 3', textAlign: 'center', padding: '24px' }}>Nenhuma foto adicionada ainda.</p>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'testimonials' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Recomendações Pendentes</h2>
                            <p className="text-muted mb-4">Aprove as avaliações de clientes para exibi-las em seu perfil público.</p>

                            {pendingReviews.length === 0 ? (
                                <p className="text-muted text-center" style={{ padding: '24px', backgroundColor: 'var(--bg-color)', borderRadius: '8px' }}>Nenhuma avaliação pendente no momento.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
                                    {pendingReviews.map(r => (
                                        <div key={r.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '16px', backgroundColor: '#fff9e6' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                                <strong>{r.clientName}</strong>
                                                <span style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>{r.rating} Estrelas</span>
                                            </div>
                                            <p style={{ color: 'var(--text-muted)', marginBottom: '12px', fontStyle: 'italic' }}>"{r.comment}"</p>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button onClick={() => handleReviewAction(r.id, 'approved')} style={{ padding: '6px 16px', backgroundColor: '#16a34a', color: 'white', borderRadius: '4px', border: 'none', fontSize: '0.875rem', cursor: 'pointer' }}>Aprovar</button>
                                                <button onClick={() => handleReviewAction(r.id, 'declined')} style={{ padding: '6px 16px', backgroundColor: '#ef4444', color: 'white', borderRadius: '4px', border: 'none', fontSize: '0.875rem', cursor: 'pointer' }}>Ocultar/Recusar</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <h2 className="dash-card-title" style={{ marginTop: '32px' }}>Recomendações Aprovadas</h2>
                            {approvedReviews.length === 0 ? (
                                <p className="text-muted text-center" style={{ padding: '24px', backgroundColor: 'var(--bg-color)', borderRadius: '8px' }}>Você ainda não aprovou nenhuma nova avaliação.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {approvedReviews.map(r => (
                                        <div key={r.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                                <strong>{r.clientName}</strong>
                                                <span style={{ color: 'var(--secondary)' }}>{r.rating} Estrelas</span>
                                            </div>
                                            <p style={{ color: 'var(--text-muted)' }}>"{r.comment}"</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'quotes' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Pedidos de Orçamento</h2>
                            <p className="text-muted mb-4">Novos pedidos de clientes aparecerão aqui.</p>

                            {pendingQuotes.length === 0 ? (
                                <p className="text-muted text-center" style={{ padding: '40px' }}>Nenhum pedido pendente no momento.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {pendingQuotes.map(q => (
                                        <div key={q.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '16px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                                                <strong>{q.clientName}</strong>
                                                <span className="text-muted text-sm">{new Date(q.date).toLocaleDateString()}</span>
                                            </div>
                                            <p style={{ margin: '4px 0' }}><strong>WhatsApp:</strong> {q.whatsapp}</p>
                                            <p style={{ margin: '4px 0' }}><strong>Serviço Desejado:</strong> {q.service}</p>
                                            {q.details && <p style={{ margin: '4px 0', color: 'var(--text-muted)' }}>"{q.details}"</p>}

                                            <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                                                <button onClick={() => handleQuoteAction(q.id, 'approved')} className="btn btn-primary" style={{ flex: 1 }}>Aceitar Trabalho</button>
                                                <button onClick={() => handleQuoteAction(q.id, 'declined')} className="btn btn-outline" style={{ flex: 1 }}>Recusar</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'agenda' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Agenda / Trabalhos Confirmados</h2>
                            <p className="text-muted mb-4">Gerencie sua agenda. Pedidos em <span style={{ color: '#eab308', fontWeight: 'bold' }}>amarelo</span> estão pendentes, em <span style={{ color: '#166534', fontWeight: 'bold' }}>verde</span> estão aprovados.</p>

                            <div style={{ height: '600px', backgroundColor: 'white', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                                <BigCalendar
                                    localizer={localizer}
                                    events={calendarEvents}
                                    startAccessor="start"
                                    endAccessor="end"
                                    culture="pt-BR"
                                    messages={{
                                        next: "Próximo",
                                        previous: "Anterior",
                                        today: "Hoje",
                                        month: "Mês",
                                        week: "Semana",
                                        day: "Dia",
                                        agenda: "Lista"
                                    }}
                                    eventPropGetter={eventStyleGetter}
                                    onSelectEvent={(event) => setSelectedEvent(event.resource)}
                                />
                            </div>

                            {selectedEvent && (
                                <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                                    <div className="modal-content" style={{ backgroundColor: 'white', padding: '32px', borderRadius: '8px', maxWidth: '500px', width: '100%' }}>
                                        <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Detalhes do Pedido</h3>
                                        <p><strong>Cliente:</strong> {selectedEvent.clientName}</p>
                                        <p><strong>Serviço:</strong> {selectedEvent.service}</p>
                                        <p><strong>Data Solicitada:</strong> {new Date(selectedEvent.date).toLocaleDateString()}</p>
                                        <p><strong>WhatsApp:</strong> {selectedEvent.whatsapp}</p>
                                        {selectedEvent.details && <p><strong>Detalhes:</strong> {selectedEvent.details}</p>}
                                        <p><strong>Status:</strong> {selectedEvent.status === 'pending' ? 'Pendente' : 'Aprovado'}</p>

                                        <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                                            {selectedEvent.status === 'pending' && (
                                                <button onClick={() => handleQuoteAction(selectedEvent.id, 'approved')} className="btn btn-primary" style={{ flex: 1 }}>Aceitar</button>
                                            )}
                                            <button onClick={() => handleQuoteAction(selectedEvent.id, 'declined')} className="btn btn-outline" style={{ flex: 1, borderColor: '#991b1b', color: '#991b1b' }}>Reprovar</button>
                                            <button onClick={() => setSelectedEvent(null)} className="btn btn-secondary">Fechar</button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'rejected' && (
                        <div className="dash-card">
                            <h2 className="dash-card-title">Pedidos Reprovados</h2>
                            <p className="text-muted mb-4">Histórico de orçamentos ou pedidos que você não pôde atender.</p>

                            {rejectedQuotes.length === 0 ? (
                                <p className="text-muted text-center" style={{ padding: '40px' }}>Nenhum pedido reprovado no momento.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {rejectedQuotes.map(q => (
                                        <div key={q.id} style={{ border: '1px solid #fecaca', backgroundColor: '#fef2f2', borderRadius: 'var(--radius-md)', padding: '16px', opacity: '0.8' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                                <strong style={{ color: '#991b1b' }}>{q.clientName}</strong>
                                                <span className="text-sm" style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: '12px' }}>Reprovado</span>
                                            </div>
                                            <p style={{ margin: '4px 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}><strong>Serviço:</strong> {q.service}</p>
                                            {q.date && <p style={{ margin: '4px 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}><strong>Data original:</strong> {new Date(q.date).toLocaleDateString()}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
