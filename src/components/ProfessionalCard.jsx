import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, BadgeCheck, Star, Crown, Home } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { Avatar, useToast } from './ui';
import './ProfessionalCard.css';

export default function ProfessionalCard({ p, favorite: initialFav = false, onFavoriteChange }) {
  const { user } = useAuth();
  const [fav, setFav] = useState(initialFav);
  const toast = useToast();
  const navigate = useNavigate();

  const toggleFav = async (e) => {
    e.preventDefault();
    if (!user) return navigate('/entrar?next=' + encodeURIComponent(location.pathname));
    try {
      const r = fav ? await api.del(`/me/favorites/${p.id}`) : await api.put(`/me/favorites/${p.id}`);
      setFav(r.favorite);
      onFavoriteChange?.(r.favorite);
      toast(r.favorite ? 'Adicionado aos favoritos' : 'Removido dos favoritos');
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <Link to={`/p/${p.slug}`} className={`pcard ${p.featured ? 'pcard-featured' : ''}`}>
      <div className="pcard-cover" style={{ backgroundImage: `${p.cover_url ? `url(${p.cover_url}), ` : ""}linear-gradient(135deg, #dbe7fe, #bfd3fe)` }}>
        {p.featured ? <span className="badge badge-accent pcard-tag"><Crown size={12} /> Destaque</span> : null}
        <button className={`pcard-fav ${fav ? 'on' : ''}`} onClick={toggleFav} aria-label={fav ? 'Remover dos favoritos' : 'Favoritar'}>
          <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="pcard-body">
        <div className="pcard-avatar"><Avatar src={p.avatar_url} name={p.display_name} size={60} /></div>
        <div className="pcard-cat">{p.category}</div>
        <h3 className="pcard-name">
          <span className="truncate">{p.display_name}</span>
          {(p.verified || p.premium_badge) ? <BadgeCheck size={17} className="text-primary" aria-label="Verificado" /> : null}
        </h3>
        {p.headline && <p className="pcard-headline">{p.headline}</p>}
        <div className="pcard-meta">
          <span className="row" style={{ gap: 4 }}>
            <Star size={14} fill="#f5b014" color="#f5b014" />
            {p.rating_count ? <><strong>{Number(p.rating_avg).toFixed(1)}</strong><span className="muted">({p.rating_count})</span></> : <span className="muted">Novo</span>}
          </span>
          <span className="row muted" style={{ gap: 4 }}><MapPin size={14} /> {p.distance_km != null ? `${String(p.distance_km).replace('.', ',')} km · ` : ''}{p.neighborhood ? `${p.neighborhood}, ${p.city}` : p.city}</span>
          {p.attends_at_home ? <span className="row muted" style={{ gap: 4 }}><Home size={14} /> Domicílio</span> : null}
        </div>
        {p.min_price_cents ? <div className="pcard-price">a partir de <strong>{money(p.min_price_cents)}</strong></div> : null}
      </div>
    </Link>
  );
}
