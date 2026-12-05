import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { categories, neighborhoods } from '../mockData';
import { Store } from 'lucide-react';
import './Register.css';

export default function Register() {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        category: '',
        customCategory: '',
        neighborhood: '',
        phone: '',
        bio: ''
    });

    const localCategories = JSON.parse(localStorage.getItem('customCategories') || '[]');
    const allCategories = [...new Set([...categories, ...localCategories])].sort();

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleRegister = (e) => {
        e.preventDefault();

        // Handle custom category
        let finalCategory = formData.category;
        if (formData.category === 'Outros' && formData.customCategory.trim() !== '') {
            finalCategory = formData.customCategory.trim();
            // Save new category to global custom list
            const updatedCategories = [...new Set([...localCategories, finalCategory])];
            localStorage.setItem('customCategories', JSON.stringify(updatedCategories));
        }

        const registrationPayload = {
            ...formData,
            category: finalCategory
        };

        localStorage.setItem('pendingRegistration', JSON.stringify(registrationPayload));
        navigate('/checkout');
    };

    return (
        <div className="register-page">
            <div className="register-container">
                <div className="register-header">
                    <Store size={48} className="register-icon" />
                    <h1>Crie sua Vitrine</h1>
                    <p>Preencha os dados abaixo e comece a receber pedidos.</p>
                </div>

                <form onSubmit={handleRegister} className="register-form">
                    <div className="form-row">
                        <div className="form-group-full">
                            <label>Nome ou Razão Social *</label>
                            <input
                                type="text"
                                name="name"
                                required
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Ex: Ana Silva ou Doçuras da Bea"
                                className="reg-input"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group-half">
                            <label>E-mail *</label>
                            <input
                                type="email"
                                name="email"
                                required
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="seu@email.com"
                                className="reg-input"
                            />
                        </div>
                        <div className="form-group-half">
                            <label>Senha *</label>
                            <input
                                type="password"
                                name="password"
                                required
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="Sua senha secreta"
                                className="reg-input"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group-half">
                            <label>Categoria de Atuação *</label>
                            <select
                                name="category"
                                required
                                value={formData.category}
                                onChange={handleChange}
                                className="reg-input"
                            >
                                <option value="">Selecione...</option>
                                {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
                                <option value="Outros">+ Outros (Especificar)</option>
                            </select>
                        </div>
                        {formData.category === 'Outros' && (
                            <div className="form-group-half">
                                <label>Qual a sua categoria? *</label>
                                <input
                                    type="text"
                                    name="customCategory"
                                    required
                                    value={formData.customCategory}
                                    onChange={handleChange}
                                    placeholder="Ex: Barbeiro"
                                    className="reg-input"
                                />
                            </div>
                        )}
                        <div className={formData.category === 'Outros' ? "form-group-full mt-4" : "form-group-half"}>
                            <label>Bairro Principal *</label>
                            <select
                                name="neighborhood"
                                required
                                value={formData.neighborhood}
                                onChange={handleChange}
                                className="reg-input"
                            >
                                <option value="">Selecione...</option>
                                {neighborhoods.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group-full">
                            <label>WhatsApp (Telefone) *</label>
                            <input
                                type="tel"
                                name="phone"
                                required
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="(18) 99999-9999"
                                className="reg-input"
                            />
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group-full">
                            <label>Sobre Você (Breve Biografia)</label>
                            <textarea
                                name="bio"
                                value={formData.bio}
                                onChange={handleChange}
                                placeholder="Fale um pouco sobre o seu trabalho, sua experiência..."
                                className="reg-input reg-textarea"
                            ></textarea>
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group-full" style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginTop: '16px' }}>
                            <input
                                type="checkbox"
                                id="lgpd-consent"
                                required
                                style={{ marginTop: '4px', width: '18px', height: '18px', cursor: 'pointer' }}
                            />
                            <label htmlFor="lgpd-consent" style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: '1.4', cursor: 'pointer' }}>
                                Li e concordo plenamente com os <Link to="/termos" className="text-primary font-medium">Termos de Uso</Link> e a <Link to="/privacidade" className="text-primary font-medium">Política de Privacidade</Link> da plataforma Vitrine Araçatuba. Entendo que meus dados profissionais serão públicos para fins de contato.
                            </label>
                        </div>
                    </div>

                    <button type="submit" className="btn btn-primary btn-register mt-4">
                        Finalizar Cadastro
                    </button>
                </form>

                <div className="register-footer">
                    Já tem uma vitrine? <Link to="/login" className="login-link">Faça Login</Link>
                </div>
            </div>
        </div>
    );
}
