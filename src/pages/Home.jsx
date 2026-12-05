import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, Briefcase, CheckCircle, MessageSquare, Star, Scissors, Monitor, Heart, PartyPopper, Wrench, ChefHat, Paintbrush } from 'lucide-react';
import { categories, neighborhoods, neighborhoodCoords, professionals } from '../mockData';
import ProfessionalCard from '../components/ProfessionalCard';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './Home.css';

// Fix for default marker icon in leaflet + vite using absolute CDNs
let DefaultIcon = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

export default function Home() {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');
    const [category, setCategory] = useState('');
    const [neighborhood, setNeighborhood] = useState('');
    const mapRef = useRef(null);
    const mapInstance = useRef(null);

    // Initialize native Leaflet map
    useEffect(() => {
        if (!mapRef.current) return;

        // Cleanup previous map instance if it exists (React 18 strict mode double-invoke fix)
        if (mapInstance.current) {
            mapInstance.current.remove();
        }

        const map = L.map(mapRef.current, {
            center: [-21.2089, -50.4328], // Araçatuba center
            zoom: 13,
            scrollWheelZoom: false
        });

        // Add Tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        // Add markers for all professionals (default to active for mock data unless specified)
        const activePros = professionals.filter(p => p.status !== 'inactive');
        activePros.forEach(prof => {
            const coords = neighborhoodCoords[prof.neighborhood] || [-21.2089, -50.4328];
            const lat = coords[0] + (Math.random() - 0.5) * 0.008;
            const lng = coords[1] + (Math.random() - 0.5) * 0.008;

            const marker = L.marker([lat, lng]).addTo(map);

            // Create popup content as raw HTML. We use navigate for routing via a global function attached to window
            const popupContent = `
                <div style="text-align: center; min-width: 150px;">
                    <strong>${prof.name}</strong><br/>
                    <span style="color: #64748b;">${prof.category}</span><br/>
                    <span>${prof.neighborhood}</span><br/>
                    <button onclick="window.navigateToProfile('${prof.id}')" style="display: inline-block; margin-top: 8px; color: #2563eb; font-weight: bold; background: none; border: none; padding: 0; cursor: pointer; text-decoration: underline;">
                        Ver Perfil
                    </button>
                </div>
            `;
            marker.bindPopup(popupContent);
        });

        mapInstance.current = map;

        return () => {
            if (mapInstance.current) {
                mapInstance.current.remove();
                mapInstance.current = null;
            }
        };
    }, []);

    // Global navigation handler for raw Leaflet popups
    useEffect(() => {
        window.navigateToProfile = (id) => {
            // Use setTimeout to ensure Leaflet click event finishes before React unmounts the map
            setTimeout(() => {
                navigate(`/profissional/${id}`);
            }, 0);
        };
        return () => {
            delete window.navigateToProfile;
        };
    }, [navigate]);

    const handleSearch = (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (searchTerm) params.append('q', searchTerm);
        if (category) params.append('categoria', category);
        if (neighborhood) params.append('bairro', neighborhood);

        navigate(`/profissionais?${params.toString()}`);
    };

    const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
    const mockOverrides = JSON.parse(localStorage.getItem('mockStatusOverrides') || '{}');
    const activeMockPros = professionals.filter(p => mockOverrides[p.id] !== 'inactive');
    const allPros = [...activeMockPros, ...localPros.filter(p => p.status === 'active')];
    const featured = allPros.slice(0, 3);

    const popularCategoriesData = [
        { name: "Cabeleireiras", icon: Scissors, color: "var(--primary)" },
        { name: "Informática", search: "Técnicos de informática e helpdesk", icon: Monitor, color: "#3b82f6" },
        { name: "Manicures", icon: Heart, color: "#ec4899" },
        { name: "Confeitaria", search: "Confeiteiras", icon: ChefHat, color: "#f59e0b" },
        { name: "Festas", search: "Decoradoras de festas", icon: PartyPopper, color: "#8b5cf6" },
        { name: "Reformas", search: "Poda de árvores", icon: Wrench, color: "#10b981" }
    ];

    return (
        <div className="home-page">
            {/* Hero Section */}
            <section className="hero">
                <div className="hero-bg-icons">
                    <Scissors size={48} className="floating-icon fi-1" />
                    <Monitor size={56} className="floating-icon fi-2" />
                    <ChefHat size={64} className="floating-icon fi-3" />
                    <PartyPopper size={40} className="floating-icon fi-4" />
                    <Wrench size={48} className="floating-icon fi-5" />
                    <Paintbrush size={56} className="floating-icon fi-6" />
                </div>
                <div className="container hero-container">
                    <div className="hero-content">
                        <h1 className="hero-title">Encontre profissionais incríveis em Araçatuba</h1>
                        <p className="hero-subtitle">A vitrine digital dos talentos da nossa cidade</p>

                        <form className="search-box" onSubmit={handleSearch}>
                            <div className="search-input-group">
                                <Search size={20} className="search-icon" />
                                <input
                                    type="text"
                                    placeholder="Qual serviço você precisa?"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="search-input"
                                />
                            </div>

                            <div className="search-filters">
                                <div className="select-wrapper">
                                    <Briefcase size={18} className="select-icon" />
                                    <select
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
                                        className="search-select"
                                    >
                                        <option value="">Todas as categorias</option>
                                        {[...new Set([...categories, ...JSON.parse(localStorage.getItem('customCategories') || '[]')])].sort().map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="select-wrapper">
                                    <MapPin size={18} className="select-icon" />
                                    <select
                                        value={neighborhood}
                                        onChange={(e) => setNeighborhood(e.target.value)}
                                        className="search-select"
                                    >
                                        <option value="">Todos os bairros</option>
                                        {neighborhoods.map(b => (
                                            <option key={b} value={b}>{b}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <button type="submit" className="btn btn-primary btn-search">
                                Buscar
                            </button>
                        </form>
                    </div>
                </div>
            </section>

            {/* Popular Categories Visual Cues */}
            <section className="popular-categories">
                <div className="container">
                    <h2 className="section-title text-center" style={{ marginBottom: '16px' }}>Serviços Populares</h2>
                    <p className="text-center text-muted mb-6" style={{ maxWidth: '600px', margin: '0 auto 40px' }}>
                        Explore a multiplicidade de nossa plataforma. Encontre especialistas para qualquer necessidade.
                    </p>
                    <div className="categories-grid">
                        {popularCategoriesData.map((cat, idx) => {
                            const Icon = cat.icon;
                            const searchQuery = cat.search !== undefined ? cat.search : cat.name;
                            return (
                                <div key={idx} className="category-card" onClick={() => {
                                    const params = new URLSearchParams();
                                    params.append('categoria', searchQuery);
                                    navigate(`/profissionais?${params.toString()}`);
                                }}>
                                    <div className="category-icon-wrapper" style={{ color: cat.color, backgroundColor: `${cat.color}15` }}>
                                        <Icon size={32} />
                                    </div>
                                    <span className="category-name">{cat.name}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Como Funciona Section */}
            <section className="how-it-works">
                <div className="container">
                    <h2 className="section-title text-center">Como funciona</h2>
                    <div className="steps-grid">
                        <div className="step-card">
                            <div className="step-icon-wrapper"><Search size={32} /></div>
                            <h3>1. Encontre</h3>
                            <p>Busque pelo serviço ou profissional ideal na sua região.</p>
                        </div>
                        <div className="step-card">
                            <div className="step-icon-wrapper"><MessageSquare size={32} /></div>
                            <h3>2. Solicite orçamento</h3>
                            <p>Entre em contato diretamente e peça um orçamento sem compromisso.</p>
                        </div>
                        <div className="step-card">
                            <div className="step-icon-wrapper"><CheckCircle size={32} /></div>
                            <h3>3. Contrate com confiança</h3>
                            <p>Feche negócio com base em avaliações reais de outros clientes.</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Featured Professionals */}
            <section className="featured">
                <div className="container">
                    <div className="featured-header">
                        <h2 className="section-title">Profissionais em Destaque</h2>
                        <Link to="/profissionais" className="text-primary font-medium">Ver todos &rarr;</Link>
                    </div>

                    <div className="professionals-grid">
                        {featured.map(prof => (
                            <ProfessionalCard key={prof.id} professional={prof} />
                        ))}
                    </div>
                </div>
            </section>

            {/* Map Section */}
            <section className="map-section">
                <div className="container">
                    <h2 className="section-title text-center">Nossos talentos por toda a cidade</h2>
                    <p className="text-center text-muted mb-4">Explore o mapa e encontre profissionais trabalhando pertinho de você em Araçatuba.</p>

                    <div className="map-wrapper">
                        <div id="home-map" ref={mapRef} className="home-map" style={{ height: '400px', width: '100%', zIndex: 1 }}></div>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="cta-section">
                <div className="container text-center">
                    <h2 className="cta-title">Você presta serviços em Araçatuba?</h2>
                    <p className="cta-text">Crie sua vitrine digital, seja encontrado por mais clientes e alavanque seus negócios.</p>
                    <Link to="/login" className="btn btn-secondary cta-btn">
                        Sou profissional – Quero minha vitrine
                    </Link>
                </div>
            </section>
        </div>
    );
}
