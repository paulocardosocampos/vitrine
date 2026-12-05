import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store } from 'lucide-react';
import { professionals } from '../mockData';

export default function Login() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    const handleLogin = (e) => {
        e.preventDefault();

        // In a real app we would check credentials in the backend.
        // For MVP, we simulate: We match the email prefix or name to a professional ID
        // Ex: "ana@gmail.com" logs into Ana (ID 1)

        // Simple mock logic: First name lowercase = simulated email
        // Or if it's a specific mock email
        const localPros = JSON.parse(localStorage.getItem('localProfessionals') || '[]');
        const allPros = [...professionals, ...localPros];

        let foundProf = allPros.find(p => p.email && email.toLowerCase() === p.email.toLowerCase());

        if (!foundProf) {
            foundProf = allPros.find(p => {
                if (!p.name) return false;
                const firstName = p.name.split(' ')[0].toLowerCase();
                return email.toLowerCase().startsWith(firstName + '@');
            });
        }

        // Provide a fallback if user just types anything for testing
        if (!foundProf) {
            if (email === 'teste@teste.com') {
                foundProf = professionals[0]; // fallback to Ana
            } else {
                setErrorMsg('Simulação: Tente usar "ana@gmail.com", "beatriz@..." ou "teste@teste.com"');
                return;
            }
        }

        // Success! Redirect passing ID in state or just to dashboard where we'll simulate the session
        // For this MVP, we will use localStorage to simulate a session
        localStorage.setItem('loggedUserId', foundProf.id);
        navigate('/dashboard');
    };

    return (
        <div style={{ minHeight: 'calc(100vh - 70px)', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-color)', padding: '20px' }}>
            <div style={{ backgroundColor: 'var(--card-bg)', padding: '40px', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)', width: '100%', maxWidth: '400px', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px', color: 'var(--primary)' }}>
                    <Store size={48} />
                </div>
                <h1 style={{ fontSize: '1.5rem', marginBottom: '8px', color: 'var(--text-main)' }}>Área do Profissional</h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>Acesse sua vitrine digital</p>

                {errorMsg && (
                    <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.875rem' }}>
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <input
                            type="email"
                            placeholder="Seu E-mail (ex: ana@gmail.com)"
                            required
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); setErrorMsg(''); }}
                            style={{ width: '100%', padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', outline: 'none' }}
                        />
                    </div>
                    <div>
                        <input
                            type="password"
                            placeholder="Sua Senha (qualquer senha loga)"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            style={{ width: '100%', padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', outline: 'none' }}
                        />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }}>
                        Entrar no Painel
                    </button>
                </form>

                <div style={{ marginTop: '24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                    Ainda não tem conta? <Link to="/cadastro" style={{ color: 'var(--primary)', fontWeight: 500 }}>Cadastre-se grátis</Link>
                </div>
            </div>
        </div>
    );
}
