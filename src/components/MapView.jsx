import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import icon from 'leaflet/dist/images/marker-icon.png';
import icon2x from 'leaflet/dist/images/marker-icon-2x.png';
import shadow from 'leaflet/dist/images/marker-shadow.png';

const pin = L.icon({ iconUrl: icon, iconRetinaUrl: icon2x, shadowUrl: shadow, iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34] });

// Pequeno deslocamento determinístico para que profissionais do mesmo bairro não se sobreponham.
const jitter = (id, k) => ((parseInt(id.replace(/\D/g, '').slice(k, k + 4) || '0', 10) % 100) - 50) / 12000;

export default function MapView({ items, center, zoom = 12 }) {
  const c = center?.lat ? [center.lat, center.lng] : [-21.2089, -50.4328];
  return (
    <div className="card" style={{ overflow: 'hidden', height: 560 }}>
      <MapContainer center={c} zoom={zoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {items.filter((p) => p.lat).map((p) => (
          <Marker key={p.id} position={[p.lat + jitter(p.id, 0), p.lng + jitter(p.id, 4)]} icon={pin}>
            <Popup>
              <strong>{p.display_name}</strong><br />
              <span>{p.category} · {[p.neighborhood, p.city].filter(Boolean).join(', ')}</span><br />
              <Link to={`/p/${p.slug}`}>Ver perfil →</Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
