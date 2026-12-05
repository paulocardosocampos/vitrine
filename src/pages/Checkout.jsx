import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { initMercadoPago, Payment } from '@mercadopago/sdk-react';
import { CheckCircle } from 'lucide-react';
import './Checkout.css';

// Initialize the Mercado Pago SDK with the user's public key
initMercadoPago('TEST-5798f44a-5c64-4f8d-9685-0c33405c7048');

export default function Checkout() {
    const navigate = useNavigate();
    const [isProcessing, setIsProcessing] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState('monthly');

    const plans = {
        monthly: { title: 'Mensal', price: 29.90, desc: 'R$ 29,90/mês' },
        semiannual: { title: 'Semestral', price: 149.90, desc: 'R$ 24,98/mês' },
        annual: { title: 'Anual', price: 249.90, desc: 'R$ 20,82/mês' }
    };

    const initialization = {
        amount: plans[selectedPlan].price,
    };

    const customization = {
        paymentMethods: {
            ticket: 'all',
            bankTransfer: 'all',
            creditCard: 'all',
            debitCard: 'all',
            mercadoPago: 'all',
        },
    };

    const onSubmit = async ({ formData }) => {
        setIsProcessing(true);

        return new Promise((resolve) => {
            setTimeout(() => {
                const pending = JSON.parse(localStorage.getItem('pendingRegistration'));
                if (pending) {
                    const newProf = {
                        id: 'new_' + Date.now(),
                        name: pending.name,
                        category: pending.category,
                        neighborhood: pending.neighborhood,
                        whatsapp: pending.phone,
                        email: pending.email,
                        description: pending.bio || 'Profissional parceiro Vitrine Araçatuba.',
                        rating: 0,
                        reviewsCount: 0,
                        avatar: `https://i.pravatar.cc/150?u=${Date.now()}`,
                        cover: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&q=80&w=800",
                        services: [],
                        gallery: [],
                        status: 'pending' // Admin needs to approve
                    };
                    const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
                    localStorage.setItem('localProfessionals', JSON.stringify([...localPros, newProf]));
                    localStorage.setItem('loggedUserId', newProf.id);
                    localStorage.removeItem('pendingRegistration');
                }

                setIsProcessing(false);
                resolve();
                alert('Pagamento processado com sucesso! Sua vitrine está aguardando aprovação do administrador.');
                navigate('/dashboard');
            }, 2000);
        });
    };

    const onError = async (error) => {
        console.error(error);
    };

    const onReady = async () => {
        // Payment Brick is ready to be shown
    };

    return (
        <div className="checkout-page">
            <div className="container checkout-container">

                <div className="checkout-plans">
                    <div className="plan-card">
                        <h2>Plano Profissional</h2>
                        <ul className="plan-features" style={{ marginBottom: '24px' }}>
                            <li><CheckCircle size={16} className="text-primary" /> Vitrine pública 24h/dia</li>
                            <li><CheckCircle size={16} className="text-primary" /> Orçamentos no WhatsApp</li>
                            <li><CheckCircle size={16} className="text-primary" /> Galeria com até 5 fotos</li>
                            <li><CheckCircle size={16} className="text-primary" /> Gestão de Recomendações</li>
                        </ul>

                        <div className="plan-options">
                            {Object.keys(plans).map(key => (
                                <button
                                    key={key}
                                    type="button"
                                    className={`plan-btn ${selectedPlan === key ? 'active' : ''}`}
                                    onClick={() => setSelectedPlan(key)}
                                >
                                    <div style={{ textAlign: 'left' }}>
                                        <strong>{plans[key].title}</strong>
                                        <div className="text-muted" style={{ fontSize: '0.875rem' }}>{plans[key].desc}</div>
                                    </div>
                                    <strong>R$ {plans[key].price.toFixed(2).replace('.', ',')}</strong>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="checkout-payment-box">
                    <h2 className="payment-title">Finalize sua Assinatura</h2>
                    <p className="text-muted mb-4">Pague via PIX, Cartão de Crédito ou Boleto diretamente pela infraestrutura segura do Mercado Pago.</p>

                    <div className="payment-brick-container" key={selectedPlan}>
                        <Payment
                            initialization={initialization}
                            customization={customization}
                            onSubmit={onSubmit}
                            onReady={onReady}
                            onError={onError}
                        />
                    </div>

                    {isProcessing && (
                        <div className="processing-overlay">
                            <div className="spinner"></div>
                            <p>Processando seu pagamento...</p>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}
