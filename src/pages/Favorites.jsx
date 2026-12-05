import { useState, useEffect } from 'react';
import { HeartCrack } from 'lucide-react';
import { professionals } from '../mockData';
import ProfessionalCard from '../components/ProfessionalCard';

export default function Favorites() {
    const [favoritePros, setFavoritePros] = useState([]);

    const loadFavorites = () => {
        const favoriteIds = JSON.parse(localStorage.getItem('vitrineFavorites') || '[]');
        const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');

        const mockOverrides = JSON.parse(localStorage.getItem('mockStatusOverrides') || '{}');

        const mergedPros = professionals.map(p => {
            const localVersion = localPros.find(lp => lp.id === p.id);
            return localVersion || p;
        }).filter(p => mockOverrides[p.id] !== 'inactive' && p.status !== 'inactive');

        const activeNewPros = localPros.filter(p => p.id.startsWith('new_') && p.status === 'active');
        const allPros = [...mergedPros, ...activeNewPros];

        // Filter out only the favorited ones
        const favorited = allPros.filter(p => favoriteIds.includes(p.id));
        setFavoritePros(favorited);
    };

    useEffect(() => {
        loadFavorites();

        // Listen for the custom event dispatched by ProfessionalCard
        window.addEventListener('favoritesUpdated', loadFavorites);

        return () => {
            window.removeEventListener('favoritesUpdated', loadFavorites);
        };
    }, []);

    return (
        <div className="container" style={{ padding: '60px 0', minHeight: '60vh' }}>
            <div style={{ marginBottom: '40px' }}>
                <h1 style={{ fontSize: '2rem', color: 'var(--text-main)', marginBottom: '8px' }}>Seus Favoritos</h1>
                <p className="text-muted">Profissionais que você salvou para contatar mais tarde.</p>
            </div>

            {favoritePros.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '80px 20px', backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-lg)' }}>
                    <HeartCrack size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px', opacity: 0.5 }} />
                    <h2 style={{ fontSize: '1.25rem', color: 'var(--text-main)', marginBottom: '8px' }}>Nenhum favorito ainda</h2>
                    <p className="text-muted" style={{ maxWidth: '400px', margin: '0 auto' }}>
                        Você ainda não salvou nenhum profissional. Navegue pela plataforma e clique no coração para adicionar aos seus favoritos.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '24px' }}>
                    {favoritePros.map(prof => (
                        <ProfessionalCard key={prof.id} professional={prof} />
                    ))}
                </div>
            )}
        </div>
    );
}
