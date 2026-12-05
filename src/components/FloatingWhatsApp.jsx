import { useState, useEffect } from 'react';
import { MessageCircle, X } from 'lucide-react';
import './FloatingWhatsApp.css';

export default function FloatingWhatsApp() {
    const [isVisible, setIsVisible] = useState(false);
    const [isTooltipVisible, setIsTooltipVisible] = useState(true);

    // Default vitrine support number or just any placeholder
    const supportNumber = "5518999999999";
    const defaultMessage = "Olá! Gostaria de tirar uma dúvida sobre a Vitrine Araçatuba.";

    const whatsappLink = `https://wa.me/${supportNumber}?text=${encodeURIComponent(defaultMessage)}`;

    useEffect(() => {
        // Show button after scrolling down a bit
        const toggleVisibility = () => {
            if (window.scrollY > 300) {
                setIsVisible(true);
            } else {
                setIsVisible(false);
            }
        };

        window.addEventListener('scroll', toggleVisibility);

        // Hide tooltip automatically after 5 seconds to not be annoying
        const tooltipTimer = setTimeout(() => {
            setIsTooltipVisible(false);
        }, 5000);

        return () => {
            window.removeEventListener('scroll', toggleVisibility);
            clearTimeout(tooltipTimer);
        };
    }, []);

    // Also allow it to be always visible on mobile, or just use the scroll logic.
    // Let's make it always visible for simplicity, just fade it in.
    useEffect(() => {
        setIsVisible(true);
    }, []);

    if (!isVisible) return null;

    return (
        <div className="floating-wa-container">
            {isTooltipVisible && (
                <div className="wa-tooltip">
                    Precisa de ajuda? Fale conosco!
                    <button className="wa-tooltip-close" onClick={() => setIsTooltipVisible(false)}>
                        <X size={12} />
                    </button>
                    <div className="wa-tooltip-tail"></div>
                </div>
            )}
            <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="floating-wa-btn"
                aria-label="Fale conosco no WhatsApp"
                onMouseEnter={() => setIsTooltipVisible(true)}
            >
                <MessageCircle size={32} />
            </a>
        </div>
    );
}
