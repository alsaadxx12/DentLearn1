import { collection, getDocs } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header';
import { db } from '../firebase';
import { addUser as fbAdd, deleteUser as fbDelete, updateUser as fbUpdate, subscribeUsers } from '../firestore';
import { useI18n } from '../I18nContext';

interface User {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: string;
    isBanned: boolean;
    photoURL?: string;
    walletBalance?: number;
    purchaseCount?: number;
}

type FilterType = 'all' | 'active' | 'banned' | 'admin';

export default function Users() {
    const { t } = useI18n();
    const [users, setUsers] = useState<User[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'user', photoURL: '' });
    const [searchQuery, setSearchQuery] = useState('');
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [activeFilter, setActiveFilter] = useState<FilterType>('all');
    const [detailUser, setDetailUser] = useState<User | null>(null);

    useEffect(() => {
        const unsub = subscribeUsers(async (data) => {
            const enriched = await Promise.all(data.map(async (u: any) => {
                try {
                    const purchasesRef = collection(db, 'users', u.id, 'purchases');
                    const snap = await getDocs(purchasesRef);
                    return { ...u, purchaseCount: snap.size };
                } catch {
                    return { ...u, purchaseCount: 0 };
                }
            }));
            setUsers(enriched);
        });
        return () => unsub();
    }, []);

    // Stats
    const stats = useMemo(() => {
        const totalBalance = users.reduce((s, u) => s + (u.walletBalance || 0), 0);
        const totalPurchases = users.reduce((s, u) => s + (u.purchaseCount || 0), 0);
        const bannedCount = users.filter(u => u.isBanned).length;
        const adminCount = users.filter(u => u.role === 'admin').length;
        const activeCount = users.filter(u => !u.isBanned).length;
        return { totalBalance, totalPurchases, bannedCount, adminCount, activeCount };
    }, [users]);

    // Filter + search
    const filteredUsers = useMemo(() => {
        let result = users;
        if (activeFilter === 'active') result = result.filter(u => !u.isBanned);
        else if (activeFilter === 'banned') result = result.filter(u => u.isBanned);
        else if (activeFilter === 'admin') result = result.filter(u => u.role === 'admin');

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(u =>
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.phone?.toLowerCase().includes(q)
            );
        }
        return result;
    }, [users, activeFilter, searchQuery]);

    const handleSave = async () => {
        if (!form.name || !form.email) return;
        await fbAdd({ ...form, isBanned: false, walletBalance: 0 });
        setShowModal(false);
        setForm({ name: '', email: '', phone: '', role: 'user', photoURL: '' });
    };

    const toggleBan = async (user: User) => {
        await fbUpdate(user.id, { isBanned: !user.isBanned });
    };

    const handleDelete = async (id: string) => {
        await fbDelete(id);
        setDeleteConfirm(null);
        if (detailUser?.id === id) setDetailUser(null);
    };

    const getInitials = (name: string) => {
        return name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    };

    const exportCSV = () => {
        const headers = [t('nameH'), t('emailH'), t('phoneH'), t('roleH'), t('balanceH'), t('coursesH'), t('statusH')];
        const rows = filteredUsers.map(u => [
            u.name, u.email, u.phone || '',
            u.role === 'admin' ? t('admin') : t('student'),
            (u.walletBalance || 0).toString(),
            (u.purchaseCount || 0).toString(),
            u.isBanned ? t('banned') : t('activeStatus'),
        ]);
        const bom = '\uFEFF';
        const csv = bom + [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `users_report_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // Filter config
    const filters: { key: FilterType; label: string; icon: string; count: number }[] = [
        { key: 'all', label: t('all'), icon: '👥', count: users.length },
        { key: 'active', label: t('activeStatus'), icon: '✅', count: stats.activeCount },
        { key: 'admin', label: t('admin'), icon: '👑', count: stats.adminCount },
        { key: 'banned', label: t('banned'), icon: '🚫', count: stats.bannedCount },
    ];

    return (
        <>
            <Header title={t('manageUsers')} subtitle={`${users.length} ${t('user')}`} />
            <div className="page-content">

                {/* ===== Stats Strip ===== */}
                <div className="users-stats">
                    <div className="users-stat-card" style={{ borderLeft: '4px solid var(--primary)' }}>
                        <div className="users-stat-icon" style={{ background: 'var(--primary-bg)', color: 'var(--primary)' }}>👥</div>
                        <div className="users-stat-info">
                            <div className="users-stat-value">{users.length}</div>
                            <div className="users-stat-label">{t('totalUsers')}</div>
                        </div>
                    </div>
                    <div className="users-stat-card" style={{ borderLeft: '4px solid #10B981' }}>
                        <div className="users-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10B981' }}>💰</div>
                        <div className="users-stat-info">
                            <div className="users-stat-value" style={{ fontSize: stats.totalBalance > 999999 ? 16 : 22 }}>
                                {stats.totalBalance.toLocaleString()}
                            </div>
                            <div className="users-stat-label">{t('totalBalances')} ({t('iqd')})</div>
                        </div>
                    </div>
                    <div className="users-stat-card" style={{ borderLeft: '4px solid #6C5CE7' }}>
                        <div className="users-stat-icon" style={{ background: 'rgba(108, 92, 231, 0.1)', color: '#6C5CE7' }}>🎓</div>
                        <div className="users-stat-info">
                            <div className="users-stat-value">{stats.totalPurchases}</div>
                            <div className="users-stat-label">{t('totalPurchases')}</div>
                        </div>
                    </div>
                    <div className="users-stat-card" style={{ borderLeft: '4px solid #EF4444' }}>
                        <div className="users-stat-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444' }}>🚫</div>
                        <div className="users-stat-info">
                            <div className="users-stat-value">{stats.bannedCount}</div>
                            <div className="users-stat-label">{t('banned')}</div>
                        </div>
                    </div>
                </div>

                {/* ===== Toolbar ===== */}
                <div className="users-toolbar">
                    <div className="users-toolbar-right">
                        <div className="users-search">
                            <input
                                placeholder={t('searchUser')}
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                            />
                            <span className="users-search-icon">🔍</span>
                        </div>
                    </div>
                    <div className="users-toolbar-left">
                        <button className="users-export-btn" onClick={exportCSV}>
                            📄 CSV
                        </button>
                        <button className="courses-add-btn" onClick={() => setShowModal(true)}>
                            ➕ {t('addUser')}
                        </button>
                    </div>
                </div>

                {/* ===== Filter Tabs ===== */}
                <div className="users-filters">
                    {filters.map(f => (
                        <button
                            key={f.key}
                            className={`users-filter-btn ${activeFilter === f.key ? 'active' : ''}`}
                            onClick={() => setActiveFilter(f.key)}
                        >
                            <span>{f.icon}</span>
                            {f.label}
                            <span className="users-filter-count">{f.count}</span>
                        </button>
                    ))}
                </div>

                {/* ===== User Cards ===== */}
                {filteredUsers.length === 0 ? (
                    <div className="users-empty">
                        <div className="users-empty-icon">👥</div>
                        <h3>{searchQuery ? t('noData') : t('noUsers')}</h3>
                        <p>{searchQuery ? '' : t('usersAppearHint')}</p>
                        {!searchQuery && (
                            <button className="courses-add-btn" style={{ margin: '0 auto' }} onClick={() => setShowModal(true)}>
                                ➕ {t('addUser')}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="users-grid">
                        {filteredUsers.map((user, idx) => (
                            <div
                                key={user.id}
                                className={`user-card ${user.isBanned ? 'banned' : ''}`}
                                style={{ animationDelay: `${idx * 0.04}s` }}
                            >
                                {/* Status indicator */}
                                <div className="user-card-status-dot">
                                    <span className={`status-dot ${user.isBanned ? 'danger' : 'success'}`} />
                                </div>

                                {/* Header: Avatar + Name */}
                                <div className="user-card-header" onClick={() => setDetailUser(user)} style={{ cursor: 'pointer' }}>
                                    <div className="user-card-avatar-wrapper">
                                        {user.photoURL ? (
                                            <img src={user.photoURL} alt={user.name} className="user-card-avatar-img" />
                                        ) : (
                                            <div className="user-card-avatar-initials">
                                                {getInitials(user.name)}
                                            </div>
                                        )}
                                        {user.role === 'admin' && (
                                            <span className="user-card-crown">👑</span>
                                        )}
                                    </div>
                                    <div className="user-card-name">{user.name}</div>
                                    <div className="user-card-email">{user.email}</div>
                                    {user.phone && (
                                        <div className="user-card-phone">📱 {user.phone}</div>
                                    )}
                                </div>

                                {/* Stats row */}
                                <div className="user-card-stats">
                                    <div className="user-card-stat">
                                        <span className="user-card-stat-value" style={{ color: '#10B981' }}>
                                            {(user.walletBalance || 0).toLocaleString()}
                                        </span>
                                        <span className="user-card-stat-label">الرصيد ({t('iqd')})</span>
                                    </div>
                                    <div className="user-card-stat-divider" />
                                    <div className="user-card-stat">
                                        <span className="user-card-stat-value" style={{ color: '#6C5CE7' }}>
                                            {user.purchaseCount || 0}
                                        </span>
                                        <span className="user-card-stat-label">المشتريات</span>
                                    </div>
                                </div>

                                {/* Badges: Role + Status */}
                                <div className="user-card-badges">
                                    <span className={`user-card-badge ${user.role === 'admin' ? 'admin' : 'user'}`}>
                                        {user.role === 'admin' ? '👑 ' + t('admin') : '👤 ' + t('student')}
                                    </span>
                                    <span className={`user-card-badge ${user.isBanned ? 'banned' : 'active'}`}>
                                        {user.isBanned ? '🚫 ' + t('banned') : '✅ ' + t('activeStatus')}
                                    </span>
                                </div>

                                {/* Actions */}
                                <div className="user-card-actions">
                                    <button
                                        className={`user-card-action ${user.isBanned ? 'activate' : 'ban'}`}
                                        onClick={() => toggleBan(user)}
                                        title={user.isBanned ? t('activate') : t('ban')}
                                    >
                                        {user.isBanned ? '✅' : '🚫'}
                                    </button>
                                    <select
                                        className="user-card-role-select"
                                        value={user.role === 'admin' ? 'admin' : 'user'}
                                        onChange={e => fbUpdate(user.id, { role: e.target.value })}
                                    >
                                        <option value="user">{t('student')}</option>
                                        <option value="admin">{t('admin')}</option>
                                    </select>
                                    <button
                                        className="user-card-action details"
                                        onClick={() => setDetailUser(user)}
                                        title={t('requestDetails')}
                                    >
                                        📋
                                    </button>
                                    <button
                                        className="user-card-action delete"
                                        onClick={() => setDeleteConfirm(user.id)}
                                        title={t('delete')}
                                    >
                                        🗑️
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ===== Add User Modal ===== */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
                        <div className="modal-header">
                            <h2>➕ {t('addNewUser')}</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
                        </div>
                        <div className="modal-body">
                            <div className="form-group">
                                <label className="form-label">{t('name')} *</label>
                                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('email')} *</label>
                                <input className="form-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" style={{ direction: 'ltr' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('phone')}</label>
                                <input className="form-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="07xxxxxxxxx" style={{ direction: 'ltr' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('profileImage')}</label>
                                <input className="form-input" value={form.photoURL} onChange={e => setForm({ ...form, photoURL: e.target.value })} placeholder="https://..." style={{ direction: 'ltr' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('role')}</label>
                                <select className="form-select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                                    <option value="user">{t('student')}</option>
                                    <option value="admin">{t('admin')}</option>
                                </select>
                            </div>
                        </div>
                        <div className="modal-footer" style={{ position: 'sticky', bottom: 0, background: 'var(--bg-card)', zIndex: 10, boxShadow: '0 -4px 12px rgba(0,0,0,0.06)' }}>
                            <button className="btn btn-primary" onClick={handleSave}>➕ {t('addUser')}</button>
                            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== User Detail Modal ===== */}
            {detailUser && (
                <div className="modal-overlay" onClick={() => setDetailUser(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
                        <div className="modal-header">
                            <h2>👤 {t('requestDetails')}</h2>
                            <button className="modal-close" onClick={() => setDetailUser(null)}>✕</button>
                        </div>
                        <div className="modal-body">
                            {/* User profile header */}
                            <div style={{ textAlign: 'center', marginBottom: 24 }}>
                                <div style={{ position: 'relative', display: 'inline-block', marginBottom: 12 }}>
                                    {detailUser.photoURL ? (
                                        <img src={detailUser.photoURL} alt={detailUser.name}
                                            style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary)' }} />
                                    ) : (
                                        <div style={{
                                            width: 80, height: 80, borderRadius: '50%',
                                            background: 'linear-gradient(135deg, var(--primary), var(--primary-light))',
                                            color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 28, fontWeight: 900,
                                        }}>{getInitials(detailUser.name)}</div>
                                    )}
                                    {detailUser.role === 'admin' && (
                                        <span style={{ position: 'absolute', bottom: -2, right: -2, fontSize: 20 }}>👑</span>
                                    )}
                                </div>
                                <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>{detailUser.name}</div>
                                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{detailUser.email}</div>
                            </div>

                            {/* Detail rows */}
                            <div className="wallet-detail-grid">
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">📱 {t('phone')}</span>
                                    <span className="wallet-detail-value">{detailUser.phone || '-'}</span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">👤 {t('role')}</span>
                                    <span className="wallet-detail-value">
                                        <span style={{
                                            padding: '3px 10px', borderRadius: 'var(--radius-full)',
                                            background: detailUser.role === 'admin' ? 'var(--accent-bg)' : 'var(--info-bg)',
                                            color: detailUser.role === 'admin' ? 'var(--accent)' : 'var(--info)',
                                            fontWeight: 700, fontSize: 12,
                                        }}>
                                            {detailUser.role === 'admin' ? '👑 ' + t('admin') : '👤 ' + t('student')}
                                        </span>
                                    </span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">💰 الرصيد</span>
                                    <span className="wallet-detail-value" style={{
                                        fontWeight: 900, fontSize: 18, color: '#10B981'
                                    }}>
                                        {(detailUser.walletBalance || 0).toLocaleString()} {t('iqd')}
                                    </span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">🎓 المشتريات</span>
                                    <span className="wallet-detail-value" style={{
                                        fontWeight: 800, color: '#6C5CE7'
                                    }}>
                                        {detailUser.purchaseCount || 0} كورس
                                    </span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">{detailUser.isBanned ? '🚫' : '✅'} {t('status')}</span>
                                    <span className="wallet-detail-value">
                                        <span style={{
                                            padding: '3px 10px', borderRadius: 'var(--radius-full)',
                                            background: detailUser.isBanned ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                                            color: detailUser.isBanned ? '#EF4444' : '#10B981',
                                            border: `1px solid ${detailUser.isBanned ? 'rgba(239,68,68,0.25)' : 'rgba(16,185,129,0.25)'}`,
                                            fontWeight: 700, fontSize: 12,
                                        }}>
                                            {detailUser.isBanned ? t('banned') : t('activeStatus')}
                                        </span>
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className={`btn ${detailUser.isBanned ? 'btn-primary' : 'btn-danger'}`}
                                onClick={() => { toggleBan(detailUser); setDetailUser(null); }}>
                                {detailUser.isBanned ? `✅ ${t('activate')}` : `🚫 ${t('ban')}`}
                            </button>
                            <button className="btn btn-danger" onClick={() => { setDetailUser(null); setDeleteConfirm(detailUser.id); }}>
                                🗑️ {t('delete')}
                            </button>
                            <button className="btn btn-secondary" onClick={() => setDetailUser(null)}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Delete Confirmation Modal ===== */}
            {deleteConfirm && (
                <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
                        <div className="modal-header" style={{ borderBottom: 'none' }}>
                            <h2>🗑️ {t('delete')}</h2>
                            <button className="modal-close" onClick={() => setDeleteConfirm(null)}>✕</button>
                        </div>
                        <div className="modal-body" style={{ textAlign: 'center', paddingBottom: 8 }}>
                            <div style={{
                                width: 72, height: 72, borderRadius: '50%', margin: '0 auto 16px',
                                background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center',
                                justifyContent: 'center', fontSize: 32,
                            }}>⚠️</div>
                            <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>
                                {t('confirmDelete')}
                            </p>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                                لا يمكن التراجع عن هذا الإجراء
                            </p>
                        </div>
                        <div className="modal-footer" style={{ justifyContent: 'center', gap: 12 }}>
                            <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirm)} style={{ minWidth: 120 }}>
                                🗑️ {t('delete')}
                            </button>
                            <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)} style={{ minWidth: 100 }}>
                                {t('cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
