import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './CookieBanner.css';

export default function CookieBanner() {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        // Check if user has already accepted cookies
        const hasAccepted = localStorage.getItem('vitrineCookieConsent');
        if (!hasAccepted) {
            setIsVisible(true);
        }
    }, []);

    const handleAccept = () => {
        localStorage.setItem('vitrineCookieConsent', 'true');
        setIsVisible(false);
    };

    if (!isVisible) return null;

    return (
        <div className="cookie-banner-container">
            <div className="cookie-banner-content">
                <div className="cookie-text">
                    <p>
                        <strong>Sua privacidade é importante para nós.</strong><br />
                        Utilizamos cookies e tecnologias semelhantes para melhorar a sua experiência em nossa plataforma, personalizar conteúdo e anúncios, e analisar nosso tráfego. Ao continuar navegando, você concorda com a nossa <Link to="/privacidade" className="cookie-link">Política de Privacidade</Link> e <Link to="/termos" className="cookie-link">Termos de Uso</Link>.
                    </p>
                </div>
                <div className="cookie-actions">
                    <button className="btn btn-primary" onClick={handleAccept}>
                        Aceitar e Fechar
                    </button>
                </div>
            </div>
        </div>
    );
}
