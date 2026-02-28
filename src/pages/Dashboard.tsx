import { useEffect, useState } from 'react';
import { useI18n } from '../I18nContext';
import Header from '../components/Header';
import { subscribeAds, subscribeCategories, subscribeCourses, subscribeTickets, subscribeUsers } from '../firestore';

interface Props {
    onNavigate: (page: string) => void;
}

export default function Dashboard({ onNavigate }: Props) {
    const { t } = useI18n();
    const [counts, setCounts] = useState({ courses: 0, users: 0, ads: 0, categories: 0, tickets: 0 });
    const [recentCourses, setRecentCourses] = useState<any[]>([]);
    const [recentUsers, setRecentUsers] = useState<any[]>([]);

    useEffect(() => {
        const unsubs = [
            subscribeCourses(d => { setCounts(c => ({ ...c, courses: d.length })); setRecentCourses(d.slice(0, 5)); }),
            subscribeUsers(d => { setCounts(c => ({ ...c, users: d.length })); setRecentUsers(d.slice(0, 5)); }),
            subscribeTickets(d => setCounts(c => ({ ...c, tickets: d.filter((x: any) => x.status === 'open').length }))),
            subscribeAds(d => setCounts(c => ({ ...c, ads: d.length }))),
            subscribeCategories(d => setCounts(c => ({ ...c, categories: d.length }))),
        ];
        return () => unsubs.forEach(u => u());
    }, []);

    const stats = [
        { label: t('totalCourses'), value: counts.courses, icon: '🎓', color: '#00B894', page: 'courses' },
        { label: t('totalUsers'), value: counts.users, icon: '👥', color: '#6C5CE7', page: 'users' },
        { label: t('categories'), value: counts.categories, icon: '📁', color: '#F39C12', page: 'categories' },
        { label: t('supportTickets'), value: counts.tickets, icon: '💬', color: '#E74C3C', page: 'support' },
    ];

    const quickActions = [
        { icon: '🎓', label: t('addNewCourse'), page: 'courses', variant: 'btn-primary' },
        { icon: '📁', label: t('manageCategories'), page: 'categories', variant: 'btn-secondary' },
        { icon: '👥', label: t('viewUsers'), page: 'users', variant: 'btn-secondary' },
        { icon: '📢', label: t('ads'), page: 'ads', variant: 'btn-secondary' },
        { icon: '💰', label: t('wallet'), page: 'wallet', variant: 'btn-secondary' },
        { icon: '💬', label: t('viewSupport'), page: 'support', variant: 'btn-secondary' },
    ];

    return (
        <>
            <Header title={t('dashboard')} subtitle={t('adminPanel')} />
            <div className="page-content">
                {/* Stats */}
                <div className="stats-grid">
                    {stats.map(stat => (
                        <div className="card stat-card" key={stat.label} onClick={() => onNavigate(stat.page)} style={{ cursor: 'pointer' }}>
                            <div className="stat-icon" style={{ background: `${stat.color}20`, color: stat.color }}>{stat.icon}</div>
                            <div className="stat-info">
                                <div className="stat-value">{stat.value}</div>
                                <div className="stat-label">{stat.label}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="grid-2" style={{ marginTop: 24 }}>
                    {/* Recent courses */}
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ fontSize: 16, fontWeight: 700 }}>🎓 {t('courses')}</h3>
                            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('courses')}>{t('viewUsers').split(' ')[0]} →</button>
                        </div>
                        {recentCourses.length === 0 ? (
                            <div className="empty-state" style={{ padding: 30 }}>
                                <div className="icon">🎓</div>
                                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{t('noCourses')}</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                {recentCourses.map(c => (
                                    <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg)', transition: 'all 0.2s' }}>
                                        {c.image ? <img src={c.image} style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', objectFit: 'cover' }} alt="" loading="lazy" /> : <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-sm)', background: 'linear-gradient(135deg, #00B894, #55E6C1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🎓</div>}
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</div>
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.instructor}</div>
                                        </div>
                                        <div style={{ fontWeight: 800, color: 'var(--primary)', fontSize: 13, whiteSpace: 'nowrap' }}>{(c.sellingPrice || 0).toLocaleString()} {t('iqd')}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Quick actions */}
                    <div className="card">
                        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>⚡ {t('quickActions')}</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            {quickActions.map(qa => (
                                <button key={qa.page} className={`btn ${qa.variant}`} onClick={() => onNavigate(qa.page)}
                                    style={{ justifyContent: 'center', padding: '14px 12px', fontSize: 13 }}>
                                    {qa.icon} {qa.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Recent users */}
                {recentUsers.length > 0 && (
                    <div className="card" style={{ marginTop: 24 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ fontSize: 16, fontWeight: 700 }}>👥 {t('users')}</h3>
                            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('users')}>{t('viewUsers').split(' ')[0]} →</button>
                        </div>
                        <div className="table-container">
                            <table>
                                <thead>
                                    <tr>
                                        <th>{t('name')}</th>
                                        <th>{t('email')}</th>
                                        <th>{t('role')}</th>
                                        <th>{t('status')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentUsers.map(u => (
                                        <tr key={u.id}>
                                            <td style={{ fontWeight: 700 }}>{u.name}</td>
                                            <td style={{ color: 'var(--text-secondary)' }}>{u.email}</td>
                                            <td><span className="badge badge-info">{u.role === 'student' ? t('student') : t('admin')}</span></td>
                                            <td><span className={`badge ${u.isBanned ? 'badge-danger' : 'badge-success'}`}>{u.isBanned ? t('banned') : t('activeStatus')}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
