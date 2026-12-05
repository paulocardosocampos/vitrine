import { Link } from 'react-router-dom';
import { Store, User, Menu, Heart } from 'lucide-react';
import './Navbar.css';

export default function Navbar() {
    return (
        <nav className="navbar">
            <div className="container nav-container">
                <Link to="/" className="nav-logo">
                    <Store className="logo-icon" />
                    <span>Vitrine Araçatuba</span>
                </Link>
                <div className="nav-links">
                    <Link to="/profissionais" className="nav-link">Explorar Profissionais</Link>
                    <Link to="/favoritos" className="nav-link" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Heart size={18} /> Favoritos
                    </Link>
                    <Link to="/login" className="btn btn-primary nav-btn">
                        <User size={18} />
                        Área do Profissional
                    </Link>
                </div>
                <button className="mobile-menu-btn">
                    <Menu size={24} />
                </button>
            </div>
        </nav>
    );
}
