import { useState, useEffect } from 'react';
import { MapPin, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import StarRating from './StarRating';
import './ProfessionalCard.css';

export default function ProfessionalCard({ professional }) {
    const [isFavorite, setIsFavorite] = useState(false);

    useEffect(() => {
        const favorites = JSON.parse(localStorage.getItem('vitrineFavorites') || '[]');
        setIsFavorite(favorites.includes(professional.id));
    }, [professional.id]);

    const toggleFavorite = (e) => {
        e.preventDefault(); // Prevent link navigation if clicked inside a link
        const favorites = JSON.parse(localStorage.getItem('vitrineFavorites') || '[]');

        let newFavorites;
        if (favorites.includes(professional.id)) {
            newFavorites = favorites.filter(id => id !== professional.id);
            setIsFavorite(false);
        } else {
            newFavorites = [...favorites, professional.id];
            setIsFavorite(true);
        }

        localStorage.setItem('vitrineFavorites', JSON.stringify(newFavorites));

        // Dispatch custom event to notify other components (like Favorites page) of the change
        window.dispatchEvent(new Event('favoritesUpdated'));
    };

    return (
        <div className="card" style={{ position: 'relative' }}>
            <button
                onClick={toggleFavorite}
                className="favorite-btn"
                style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    background: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 10,
                    color: isFavorite ? '#ef4444' : 'var(--text-muted)',
                    transition: 'all 0.2s ease'
                }}
                title={isFavorite ? "Remover dos Favoritos" : "Adicionar aos Favoritos"}
            >
                <Heart size={20} fill={isFavorite ? "#ef4444" : "none"} />
            </button>
            <div className="card-header">
                <img
                    src={professional.avatar}
                    alt={professional.name}
                    className="card-avatar"
                />
                <div className="card-info">
                    <h3 className="card-name">{professional.name}</h3>
                    <p className="card-category">{professional.category}</p>
                </div>
            </div>

            <div className="card-body">
                <div className="card-location">
                    <MapPin size={16} />
                    <span>{professional.neighborhood}, Araçatuba</span>
                </div>

                <div style={{ marginTop: '12px' }}>
                    <StarRating rating={professional.rating} count={professional.reviewsCount} />
                </div>
            </div>

            <div className="card-footer">
                <Link to={`/profissional/${professional.id}`} className="btn btn-primary" style={{ width: '100%' }}>
                    Ver Vitrine
                </Link>
            </div>
        </div>
    );
}
