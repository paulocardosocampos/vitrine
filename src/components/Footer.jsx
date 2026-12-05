import { Link } from 'react-router-dom';

export default function Footer() {
    return (
        <footer style={{ backgroundColor: '#0f172a', color: '#f8fafc', padding: '40px 0', marginTop: 'auto' }}>
            <div className="container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>Vitrine Araçatuba</h3>
                <p style={{ color: '#94a3b8', textAlign: 'center', maxWidth: '400px' }}>
                    Conectando os melhores profissionais autônomos da cidade aos clientes que precisam dos seus serviços.
                </p>
                <div style={{ display: 'flex', gap: '24px', marginTop: '8px' }}>
                    <Link to="/" style={{ color: '#94a3b8' }}>Início</Link>
                    <Link to="/profissionais" style={{ color: '#94a3b8' }}>Profissionais</Link>
                    <Link to="/login" style={{ color: '#94a3b8' }}>Sou Profissional</Link>
                </div>
                <div style={{ display: 'flex', gap: '24px', marginTop: '4px' }}>
                    <Link to="/privacidade" style={{ color: '#64748b', fontSize: '0.85rem' }}>Política de Privacidade</Link>
                    <Link to="/termos" style={{ color: '#64748b', fontSize: '0.85rem' }}>Termos de Uso</Link>
                </div>
                <p style={{ marginTop: '24px', color: '#64748b', fontSize: '0.875rem' }}>
                    &copy; {new Date().getFullYear()} Vitrine Araçatuba. MVP Criado com React.
                </p>
            </div>
        </footer>
    );
}
