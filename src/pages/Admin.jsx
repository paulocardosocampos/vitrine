import { useState, useEffect } from 'react';
import { Users, BarChart3, ShieldCheck, CheckCircle, XCircle } from 'lucide-react';
import { professionals } from '../mockData';
import './Admin.css';

export default function Admin() {
    const [activeTab, setActiveTab] = useState('overview');
    const [localPros, setLocalPros] = useState([]);
    const [mockOverrides, setMockOverrides] = useState({});

    useEffect(() => {
        setLocalPros(JSON.parse(localStorage.getItem('localProfessionals') || '[]'));
        setMockOverrides(JSON.parse(localStorage.getItem('mockStatusOverrides') || '{}'));
    }, []);

    const combinedPros = [
        ...professionals.map(p => ({ ...p, status: mockOverrides[p.id] || 'active' })),
        ...localPros
    ];

    const stats = {
        totalPros: combinedPros.length,
        activePros: combinedPros.filter(p => p.status === 'active').length,
        totalVisits: 12540,
        newThisMonth: 12 + localPros.length
    };

    const handleApprove = (id) => {
        const updated = localPros.map(p => p.id === id ? { ...p, status: 'active' } : p);
        localStorage.setItem('localProfessionals', JSON.stringify(updated));
        setLocalPros(updated);
    };

    const handleToggleStatus = (id, newStatus) => {
        if (id.startsWith('new_')) {
            const updated = localPros.map(p => p.id === id ? { ...p, status: newStatus } : p);
            localStorage.setItem('localProfessionals', JSON.stringify(updated));
            setLocalPros(updated);
        } else {
            const updatedOverrides = { ...mockOverrides, [id]: newStatus };
            localStorage.setItem('mockStatusOverrides', JSON.stringify(updatedOverrides));
            setMockOverrides(updatedOverrides);
        }
    };

    return (
        <div className="admin-page">
            <div className="container admin-container">
                <div className="admin-header">
                    <ShieldCheck size={32} className="text-primary" />
                    <div>
                        <h1>Painel de Gestão (Admin)</h1>
                        <p className="text-muted">Gerencie a plataforma Vitrine Araçatuba</p>
                    </div>
                </div>

                <div className="admin-layout">
                    {/* Sidebar */}
                    <aside className="admin-sidebar">
                        <nav className="admin-nav">
                            <button
                                className={`admin-nav-btn ${activeTab === 'overview' ? 'active' : ''}`}
                                onClick={() => setActiveTab('overview')}
                            >
                                <BarChart3 size={18} /> Visão Geral
                            </button>
                            <button
                                className={`admin-nav-btn ${activeTab === 'professionals' ? 'active' : ''}`}
                                onClick={() => setActiveTab('professionals')}
                            >
                                <Users size={18} /> Profissionais
                            </button>
                        </nav>
                    </aside>

                    {/* Content */}
                    <main className="admin-content">
                        {activeTab === 'overview' && (
                            <div className="admin-card">
                                <h2 className="admin-card-title">Visão Geral da Plataforma</h2>
                                <div className="admin-stats-grid">
                                    <div className="admin-stat-box">
                                        <div className="admin-stat-value text-primary">{stats.totalPros}</div>
                                        <div className="admin-stat-label">Total de Cadastros</div>
                                    </div>
                                    <div className="admin-stat-box">
                                        <div className="admin-stat-value" style={{ color: '#16a34a' }}>{stats.activePros}</div>
                                        <div className="admin-stat-label">Vitrines Ativas</div>
                                    </div>
                                    <div className="admin-stat-box">
                                        <div className="admin-stat-value">{stats.totalVisits.toLocaleString('pt-BR')}</div>
                                        <div className="admin-stat-label">Acessos Totais</div>
                                    </div>
                                    <div className="admin-stat-box">
                                        <div className="admin-stat-value" style={{ color: 'var(--secondary)' }}>{stats.newThisMonth}</div>
                                        <div className="admin-stat-label">Novos (Este Mês)</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'professionals' && (
                            <div className="admin-card">
                                <h2 className="admin-card-title">Gerenciamento de Profissionais</h2>
                                <p className="text-muted mb-4">Aprove, oculte ou analise as vitrines dos profissionais cadastrados.</p>

                                <div className="table-responsive">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>Nome</th>
                                                <th>Categoria</th>
                                                <th>Bairro</th>
                                                <th>Status</th>
                                                <th>Ações</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {combinedPros.map((prof, index) => (
                                                <tr key={prof.id}>
                                                    <td><strong>{prof.name}</strong></td>
                                                    <td>{prof.category}</td>
                                                    <td>{prof.neighborhood}</td>
                                                    <td>
                                                        {prof.status === 'pending' && <span className="status-badge status-pending">Pendente</span>}
                                                        {prof.status === 'active' && <span className="status-badge status-active">Ativo</span>}
                                                        {prof.status === 'inactive' && <span className="status-badge" style={{ backgroundColor: '#f1f5f9', color: '#64748b' }}>Inativo</span>}
                                                    </td>
                                                    <td>
                                                        <div className="admin-actions">
                                                            {prof.status === 'active' && (
                                                                <button className="btn-icon" title="Inativar Vitrine" onClick={() => handleToggleStatus(prof.id, 'inactive')}>
                                                                    <XCircle size={18} color="#ef4444" />
                                                                </button>
                                                            )}
                                                            {(prof.status === 'pending' || prof.status === 'inactive') && (
                                                                <button className="btn-icon" title={prof.status === 'pending' ? "Aprovar Vitrine" : "Reativar Vitrine"} onClick={() => handleToggleStatus(prof.id, 'active')}>
                                                                    <CheckCircle size={18} color="#22c55e" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </div>
    );
}
