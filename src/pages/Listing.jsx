import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, Star } from 'lucide-react';
import { categories, neighborhoods, professionals } from '../mockData';
import ProfessionalCard from '../components/ProfessionalCard';
import './Listing.css';

export default function Listing() {
    const [searchParams, setSearchParams] = useSearchParams();

    const [q, setQ] = useState(searchParams.get('q') || '');
    const [category, setCategory] = useState(searchParams.get('categoria') || '');
    const [neighborhood, setNeighborhood] = useState(searchParams.get('bairro') || '');
    const [minRating, setMinRating] = useState(Number(searchParams.get('avaliacao')) || 0);

    // Update logic when URL changes
    useEffect(() => {
        setQ(searchParams.get('q') || '');
        setCategory(searchParams.get('categoria') || '');
        setNeighborhood(searchParams.get('bairro') || '');
        setMinRating(Number(searchParams.get('avaliacao')) || 0);
    }, [searchParams]);

    const handleFilterChange = (key, value) => {
        const params = new URLSearchParams(searchParams);
        if (value) {
            params.set(key, value);
        } else {
            params.delete(key);
        }
        setSearchParams(params);
    };

    const filteredProfessionals = useMemo(() => {
        const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
        const mockOverrides = JSON.parse(localStorage.getItem('mockStatusOverrides') || '{}');

        const mergedPros = professionals.map(p => {
            const localVersion = localPros.find(lp => lp.id === p.id);
            return localVersion || p;
        }).filter(p => mockOverrides[p.id] !== 'inactive' && p.status !== 'inactive');

        const activeNewPros = localPros.filter(p => p.id.startsWith('new_') && p.status === 'active');
        const allPros = [...mergedPros, ...activeNewPros];

        return allPros.filter(p => {
            const matchQ = q === '' || p.name.toLowerCase().includes(q.toLowerCase()) || p.description.toLowerCase().includes(q.toLowerCase());
            const matchCat = category === '' || p.category === category;
            const matchNeigh = neighborhood === '' || p.neighborhood === neighborhood;
            const matchRating = p.rating >= minRating;
            return matchQ && matchCat && matchNeigh && matchRating;
        });
    }, [q, category, neighborhood, minRating]);

    return (
        <div className="listing-page">
            <div className="listing-header">
                <div className="container">
                    <h1>Encontre o Profissional Ideal</h1>
                    <p>Explore os melhores talentos de Araçatuba</p>
                </div>
            </div>

            <div className="container listing-layout">
                {/* Sidebar Filters */}
                <aside className="filters-sidebar">
                    <div className="filters-card">
                        <div className="filters-title">
                            <Filter size={20} />
                            <h2>Filtros</h2>
                        </div>

                        <div className="filter-group">
                            <label>Busca por nome/palavra</label>
                            <input
                                type="text"
                                value={q}
                                onChange={(e) => handleFilterChange('q', e.target.value)}
                                placeholder="Ex: Ana, Bolo..."
                                className="filter-input"
                            />
                        </div>

                        <div className="filter-group">
                            <label>Categoria</label>
                            <select
                                value={category}
                                onChange={(e) => handleFilterChange('categoria', e.target.value)}
                                className="filter-input"
                            >
                                <option value="">Todas</option>
                                {[...new Set([...categories, ...JSON.parse(localStorage.getItem('customCategories') || '[]')])].sort().map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>

                        <div className="filter-group">
                            <label>Bairro</label>
                            <select
                                value={neighborhood}
                                onChange={(e) => handleFilterChange('bairro', e.target.value)}
                                className="filter-input"
                            >
                                <option value="">Todos</option>
                                {neighborhoods.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>

                        <div className="filter-group">
                            <label>Avaliação mínima</label>
                            <div className="rating-filter">
                                {[0, 3, 4, 4.5, 4.8].map(rating => (
                                    <button
                                        key={rating}
                                        className={`rating-btn ${minRating === rating ? 'active' : ''}`}
                                        onClick={() => handleFilterChange('avaliacao', rating === 0 ? '' : rating.toString())}
                                    >
                                        {rating === 0 ? 'Todas' : (
                                            <>
                                                {rating}+ <Star size={14} fill="currentColor" />
                                            </>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            className="btn btn-outline filter-reset-btn"
                            onClick={() => setSearchParams(new URLSearchParams())}
                        >
                            Limpar Filtros
                        </button>
                    </div>
                </aside>

                {/* Results Grid */}
                <main className="listing-results">
                    <div className="results-header">
                        <p><strong>{filteredProfessionals.length}</strong> profissionais encontrados</p>
                    </div>

                    {filteredProfessionals.length > 0 ? (
                        <div className="professionals-grid">
                            {filteredProfessionals.map(prof => (
                                <ProfessionalCard key={prof.id} professional={prof} />
                            ))}
                        </div>
                    ) : (
                        <div className="empty-state">
                            <h3>Nenhum profissional encontrado</h3>
                            <p>Tente ajustar ou limpar os filtros para ver mais resultados.</p>
                            <button
                                className="btn btn-primary mt-4"
                                onClick={() => setSearchParams(new URLSearchParams())}
                            >
                                Limpar filtros
                            </button>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
