import { Star, StarHalf } from 'lucide-react';

export default function StarRating({ rating, count = null }) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <div style={{ display: 'flex', color: 'var(--secondary)' }}>
                {[...Array(fullStars)].map((_, i) => (
                    <Star key={`full-${i}`} size={16} fill="currentColor" />
                ))}
                {hasHalfStar && <StarHalf size={16} fill="currentColor" />}
                {[...Array(emptyStars)].map((_, i) => (
                    <Star key={`empty-${i}`} size={16} color="var(--border-color)" />
                ))}
            </div>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', marginLeft: '4px' }}>
                {rating.toFixed(1)}
            </span>
            {count !== null && (
                <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginLeft: '4px' }}>
                    ({count} avaliações)
                </span>
            )}
        </div>
    );
}
