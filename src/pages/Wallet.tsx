import { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header';
import { cleanupOldRejectedRequests, deleteWalletRequest, updateWalletRequest as fbUpdate, subscribeWallet, updateUserBalance } from '../firestore';
import { useI18n } from '../I18nContext';

interface WalletRequest {
    id: string; userName: string; userEmail?: string; userId?: string;
    type: string; amount: number; status: string; notes: string;
    receiptImage?: string; createdAt?: any; rejectionReason?: string;
}

type TabKey = 'all' | 'pending' | 'approved' | 'rejected';

export default function Wallet() {
    const { t } = useI18n();
    const [requests, setRequests] = useState<WalletRequest[]>([]);
    const [tab, setTab] = useState<TabKey>('pending');
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [rejectModalReq, setRejectModalReq] = useState<WalletRequest | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
    const [detailReq, setDetailReq] = useState<WalletRequest | null>(null);

    useEffect(() => { const unsub = subscribeWallet(d => setRequests(d)); cleanupOldRejectedRequests(); return () => unsub(); }, []);

    // Computed stats
    const stats = useMemo(() => {
        const pendingCount = requests.filter(r => r.status === 'pending').length;
        const approvedCount = requests.filter(r => r.status === 'approved').length;
        const rejectedCount = requests.filter(r => r.status === 'rejected').length;
        const totalDep = requests.filter(r => r.type === 'deposit' && r.status === 'approved').reduce((s, r) => s + (r.amount || 0), 0);
        const totalWith = requests.filter(r => r.type === 'withdraw' && r.status === 'approved').reduce((s, r) => s + (r.amount || 0), 0);
        const netBalance = totalDep - totalWith;
        return { pendingCount, approvedCount, rejectedCount, totalDep, totalWith, netBalance };
    }, [requests]);

    // Filter by tab + search
    const filtered = useMemo(() => {
        return requests
            .filter(r => tab === 'all' ? true : r.status === tab)
            .filter(r => {
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase();
                return (r.userName || '').toLowerCase().includes(q) ||
                    (r.userEmail || '').toLowerCase().includes(q);
            });
    }, [requests, tab, searchQuery]);

    const getTabCount = (key: string) => key === 'all' ? requests.length : requests.filter(r => r.status === key).length;

    const handleApprove = async (req: WalletRequest) => {
        try {
            await fbUpdate(req.id, { status: 'approved' });
            if (req.userId) {
                const balanceChange = req.type === 'deposit' ? req.amount : -req.amount;
                await updateUserBalance(req.userId, balanceChange);
            }
        } catch (err) {
            console.error('Approval error:', err);
        }
    };

    const openRejectModal = (req: WalletRequest) => {
        setRejectModalReq(req);
        setRejectionReason('');
    };

    const confirmReject = async () => {
        if (!rejectModalReq || !rejectionReason.trim()) return;
        await fbUpdate(rejectModalReq.id, {
            status: 'rejected',
            rejectionReason: rejectionReason.trim(),
            rejectedAt: new Date(),
        });
        setRejectModalReq(null);
        setRejectionReason('');
    };

    const handleDelete = async (id: string) => {
        await deleteWalletRequest(id);
        setDeleteConfirmId(null);
        if (detailReq?.id === id) setDetailReq(null);
    };

    const formatDate = (d: any) => {
        if (!d) return '-';
        const date = d.toDate ? d.toDate() : new Date(d);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const hours = String(date.getHours()).padStart(2, '0');
        const mins = String(date.getMinutes()).padStart(2, '0');
        return `${day}/${month}/${year} ${hours}:${mins}`;
    };

    const getStatusInfo = (status: string) => {
        switch (status) {
            case 'pending': return { label: t('pending'), icon: '⏳', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.25)' };
            case 'approved': return { label: t('approved'), icon: '✅', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)', border: 'rgba(16, 185, 129, 0.25)' };
            case 'rejected': return { label: t('rejected'), icon: '❌', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.25)' };
            default: return { label: status, icon: '📋', color: '#6B7280', bg: 'rgba(107, 114, 128, 0.1)', border: 'rgba(107, 114, 128, 0.25)' };
        }
    };

    const getTypeInfo = (type: string) => {
        return type === 'deposit'
            ? { label: t('deposit'), icon: '📥', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)' }
            : { label: t('withdraw'), icon: '📤', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.1)' };
    };

    // Tabs config
    const tabsConfig: { key: TabKey; icon: string }[] = [
        { key: 'all', icon: '📋' },
        { key: 'pending', icon: '⏳' },
        { key: 'approved', icon: '✅' },
        { key: 'rejected', icon: '❌' },
    ];

    const tabLabels: Record<TabKey, string> = {
        all: t('allRequests'),
        pending: t('pending'),
        approved: t('approved'),
        rejected: t('rejected'),
    };

    return (
        <>
            <Header title={t('manageWallet')} subtitle={`${stats.pendingCount} ${t('pendingRequests')}`} />
            <div className="page-content">

                {/* ===== Stats Cards ===== */}
                <div className="wallet-stats">
                    <div className="wallet-stat-card" style={{ borderLeft: '4px solid #F59E0B' }}>
                        <div className="wallet-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#F59E0B' }}>⏳</div>
                        <div className="wallet-stat-info">
                            <div className="wallet-stat-value" style={{ color: '#F59E0B' }}>{stats.pendingCount}</div>
                            <div className="wallet-stat-label">{t('pendingRequests')}</div>
                        </div>
                    </div>
                    <div className="wallet-stat-card" style={{ borderLeft: '4px solid #10B981' }}>
                        <div className="wallet-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10B981' }}>📥</div>
                        <div className="wallet-stat-info">
                            <div className="wallet-stat-value" style={{ color: '#10B981' }}>{stats.totalDep.toLocaleString()}</div>
                            <div className="wallet-stat-label">{t('totalDeposits')} ({t('iqd')})</div>
                        </div>
                    </div>
                    <div className="wallet-stat-card" style={{ borderLeft: '4px solid #EF4444' }}>
                        <div className="wallet-stat-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444' }}>📤</div>
                        <div className="wallet-stat-info">
                            <div className="wallet-stat-value" style={{ color: '#EF4444' }}>{stats.totalWith.toLocaleString()}</div>
                            <div className="wallet-stat-label">{t('totalWithdrawals')} ({t('iqd')})</div>
                        </div>
                    </div>
                    <div className="wallet-stat-card" style={{ borderLeft: '4px solid #6C5CE7' }}>
                        <div className="wallet-stat-icon" style={{ background: 'rgba(108, 92, 231, 0.1)', color: '#6C5CE7' }}>💎</div>
                        <div className="wallet-stat-info">
                            <div className="wallet-stat-value" style={{ color: '#6C5CE7' }}>{stats.netBalance.toLocaleString()}</div>
                            <div className="wallet-stat-label">{t('netBalance')} ({t('iqd')})</div>
                        </div>
                    </div>
                </div>

                {/* ===== Toolbar: Search + Tabs ===== */}
                <div className="wallet-toolbar">
                    <div className="wallet-search">
                        <input
                            placeholder={t('searchUserEmail')}
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                        />
                        <span className="wallet-search-icon">🔍</span>
                    </div>
                    <div className="wallet-tabs">
                        {tabsConfig.map(tb => (
                            <button
                                key={tb.key}
                                className={`wallet-tab ${tab === tb.key ? 'active' : ''}`}
                                onClick={() => setTab(tb.key)}
                            >
                                <span className="wallet-tab-icon">{tb.icon}</span>
                                {tabLabels[tb.key]}
                                <span className="wallet-tab-count">{getTabCount(tb.key)}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* ===== Request Cards ===== */}
                {filtered.length === 0 ? (
                    <div className="wallet-empty">
                        <div className="wallet-empty-icon">💰</div>
                        <h3>{t('noRequests')}</h3>
                        <p>{t('walletRequestsHint')}</p>
                    </div>
                ) : (
                    <div className="wallet-list">
                        {filtered.map((req, idx) => {
                            const statusInfo = getStatusInfo(req.status);
                            const typeInfo = getTypeInfo(req.type);
                            return (
                                <div
                                    key={req.id}
                                    className="wallet-request-card"
                                    style={{ animationDelay: `${idx * 0.04}s` }}
                                >
                                    {/* Top Row: User + Status */}
                                    <div className="wallet-card-header">
                                        <div className="wallet-card-user">
                                            <div className="wallet-card-avatar">
                                                {(req.userName || '?')[0].toUpperCase()}
                                            </div>
                                            <div className="wallet-card-user-info">
                                                <div className="wallet-card-user-name">{req.userName}</div>
                                                <div className="wallet-card-user-email">{req.userEmail || '-'}</div>
                                            </div>
                                        </div>
                                        <div className="wallet-card-status-row">
                                            <span className="wallet-card-status" style={{ background: statusInfo.bg, color: statusInfo.color, border: `1px solid ${statusInfo.border}` }}>
                                                {statusInfo.icon} {statusInfo.label}
                                            </span>
                                            <span className="wallet-card-type" style={{ background: typeInfo.bg, color: typeInfo.color }}>
                                                {typeInfo.icon} {typeInfo.label}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Middle: Amount + Details */}
                                    <div className="wallet-card-body">
                                        <div className="wallet-card-amount-section">
                                            <div className="wallet-card-amount" style={{ color: typeInfo.color }}>
                                                {req.type === 'deposit' ? '+' : '-'}{(req.amount || 0).toLocaleString()}
                                                <span className="wallet-card-currency">{t('iqd')}</span>
                                            </div>
                                            <div className="wallet-card-date">
                                                🕐 {formatDate(req.createdAt)}
                                            </div>
                                        </div>

                                        {/* Receipt thumbnail */}
                                        {req.receiptImage && (
                                            <div className="wallet-card-receipt" onClick={() => setPreviewImage(req.receiptImage || null)}>
                                                <img src={req.receiptImage} alt={t('receipt')} />
                                                <div className="wallet-card-receipt-overlay">🔍</div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Rejection reason */}
                                    {req.status === 'rejected' && req.rejectionReason && (
                                        <div className="wallet-card-rejection">
                                            <span className="wallet-card-rejection-icon">⚠️</span>
                                            <span>{req.rejectionReason}</span>
                                        </div>
                                    )}

                                    {/* Notes */}
                                    {req.notes && (
                                        <div className="wallet-card-notes">
                                            📝 {req.notes}
                                        </div>
                                    )}

                                    {/* Actions */}
                                    <div className="wallet-card-actions">
                                        {req.status === 'pending' && (
                                            <>
                                                <button className="wallet-action-btn approve" onClick={() => handleApprove(req)}>
                                                    ✅ {t('approve')}
                                                </button>
                                                <button className="wallet-action-btn reject" onClick={() => openRejectModal(req)}>
                                                    ❌ {t('reject')}
                                                </button>
                                            </>
                                        )}
                                        <button className="wallet-action-btn details" onClick={() => setDetailReq(req)}>
                                            📋 {t('requestDetails')}
                                        </button>
                                        <button
                                            className="wallet-action-btn delete"
                                            onClick={() => setDeleteConfirmId(req.id)}
                                        >
                                            🗑️
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* ===== Receipt Image Preview Modal ===== */}
            {previewImage && (
                <div className="modal-overlay" onClick={() => setPreviewImage(null)}>
                    <div style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%' }} onClick={e => e.stopPropagation()}>
                        <img src={previewImage} alt={t('receipt')}
                            style={{ maxWidth: '100%', maxHeight: '85vh', borderRadius: 16, boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }} />
                        <button onClick={() => setPreviewImage(null)} style={{
                            position: 'absolute', top: -14, right: -14, width: 40, height: 40, borderRadius: '50%',
                            background: 'linear-gradient(135deg, #EF4444, #DC2626)', color: '#FFF', border: '3px solid #FFF',
                            fontSize: 18, cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center',
                            fontWeight: 700, boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                        }}>✕</button>
                    </div>
                </div>
            )}

            {/* ===== Rejection Reason Modal ===== */}
            {rejectModalReq && (
                <div className="modal-overlay" onClick={() => setRejectModalReq(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
                        <div className="modal-header">
                            <h2>❌ {t('rejectionReason')}</h2>
                            <button className="modal-close" onClick={() => setRejectModalReq(null)}>✕</button>
                        </div>
                        <div className="modal-body">
                            {/* Request summary */}
                            <div style={{
                                padding: 16, borderRadius: 'var(--radius-md)', background: 'var(--bg)',
                                border: '1px solid var(--border)', marginBottom: 20,
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                                    <span style={{ fontWeight: 700, fontSize: 14 }}>{rejectModalReq.userName}</span>
                                    <span style={{ fontWeight: 800, color: '#EF4444' }}>{(rejectModalReq.amount || 0).toLocaleString()} {t('iqd')}</span>
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                    {rejectModalReq.type === 'deposit' ? '📥 ' + t('deposit') : '📤 ' + t('withdraw')}
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="form-label">{t('rejectionReason')} *</label>
                                <textarea
                                    className="form-textarea"
                                    value={rejectionReason}
                                    onChange={e => setRejectionReason(e.target.value)}
                                    placeholder={t('rejectionReason') + '...'}
                                    rows={3}
                                    style={{ textAlign: 'right' }}
                                />
                            </div>
                            {!rejectionReason.trim() && (
                                <p style={{ color: '#EF4444', fontSize: 12, marginTop: -8 }}>⚠️ {t('rejectionReason')} {t('required')}</p>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-danger" onClick={confirmReject} disabled={!rejectionReason.trim()}
                                style={{ opacity: !rejectionReason.trim() ? 0.5 : 1 }}>
                                ❌ {t('reject')}
                            </button>
                            <button className="btn btn-secondary" onClick={() => setRejectModalReq(null)}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Delete Confirmation Modal ===== */}
            {deleteConfirmId && (
                <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
                        <div className="modal-header" style={{ borderBottom: 'none' }}>
                            <h2>🗑️ {t('deleteRequest')}</h2>
                            <button className="modal-close" onClick={() => setDeleteConfirmId(null)}>✕</button>
                        </div>
                        <div className="modal-body" style={{ textAlign: 'center', paddingBottom: 8 }}>
                            <div style={{
                                width: 72, height: 72, borderRadius: '50%', margin: '0 auto 16px',
                                background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center',
                                justifyContent: 'center', fontSize: 32,
                            }}>🗑️</div>
                            <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>
                                {t('confirmDeleteRequest')}
                            </p>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                                {t('cannotUndo')}
                            </p>
                        </div>
                        <div className="modal-footer" style={{ justifyContent: 'center', gap: 12 }}>
                            <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirmId)}
                                style={{ minWidth: 120 }}>
                                🗑️ {t('delete')}
                            </button>
                            <button className="btn btn-secondary" onClick={() => setDeleteConfirmId(null)}
                                style={{ minWidth: 100 }}>
                                {t('cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Detail Modal ===== */}
            {detailReq && (
                <div className="modal-overlay" onClick={() => setDetailReq(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
                        <div className="modal-header">
                            <h2>📋 {t('requestDetails')}</h2>
                            <button className="modal-close" onClick={() => setDetailReq(null)}>✕</button>
                        </div>
                        <div className="modal-body">
                            {/* Detail rows */}
                            <div className="wallet-detail-grid">
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">👤 {t('user')}</span>
                                    <span className="wallet-detail-value">{detailReq.userName}</span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">📧 {t('email')}</span>
                                    <span className="wallet-detail-value" style={{ fontSize: 12 }}>{detailReq.userEmail || '-'}</span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">{getTypeInfo(detailReq.type).icon} {t('type')}</span>
                                    <span className="wallet-detail-value">
                                        <span style={{
                                            padding: '3px 10px', borderRadius: 'var(--radius-full)',
                                            background: getTypeInfo(detailReq.type).bg, color: getTypeInfo(detailReq.type).color,
                                            fontWeight: 700, fontSize: 12,
                                        }}>
                                            {getTypeInfo(detailReq.type).label}
                                        </span>
                                    </span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">💰 {t('amount')}</span>
                                    <span className="wallet-detail-value" style={{
                                        fontWeight: 900, fontSize: 18,
                                        color: detailReq.type === 'deposit' ? '#10B981' : '#EF4444'
                                    }}>
                                        {(detailReq.amount || 0).toLocaleString()} {t('iqd')}
                                    </span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">{getStatusInfo(detailReq.status).icon} {t('status')}</span>
                                    <span className="wallet-detail-value">
                                        <span style={{
                                            padding: '3px 10px', borderRadius: 'var(--radius-full)',
                                            background: getStatusInfo(detailReq.status).bg,
                                            color: getStatusInfo(detailReq.status).color,
                                            border: `1px solid ${getStatusInfo(detailReq.status).border}`,
                                            fontWeight: 700, fontSize: 12,
                                        }}>
                                            {getStatusInfo(detailReq.status).label}
                                        </span>
                                    </span>
                                </div>
                                <div className="wallet-detail-row">
                                    <span className="wallet-detail-label">🕐 {t('date')}</span>
                                    <span className="wallet-detail-value">{formatDate(detailReq.createdAt)}</span>
                                </div>
                                {detailReq.notes && (
                                    <div className="wallet-detail-row">
                                        <span className="wallet-detail-label">📝 {t('notes')}</span>
                                        <span className="wallet-detail-value">{detailReq.notes}</span>
                                    </div>
                                )}
                                {detailReq.rejectionReason && (
                                    <div className="wallet-detail-row" style={{ background: 'rgba(239,68,68,0.05)' }}>
                                        <span className="wallet-detail-label">⚠️ {t('rejectionReason')}</span>
                                        <span className="wallet-detail-value" style={{ color: '#EF4444', fontWeight: 600 }}>{detailReq.rejectionReason}</span>
                                    </div>
                                )}
                            </div>

                            {/* Receipt Image */}
                            {detailReq.receiptImage && (
                                <div style={{ marginTop: 16 }}>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                                        🧾 {t('receipt')}
                                    </div>
                                    <img src={detailReq.receiptImage} alt={t('receipt')}
                                        onClick={() => setPreviewImage(detailReq.receiptImage || null)}
                                        style={{
                                            width: '100%', maxHeight: 200, objectFit: 'cover',
                                            borderRadius: 'var(--radius-md)', cursor: 'pointer',
                                            border: '1px solid var(--border)',
                                        }} />
                                </div>
                            )}
                        </div>
                        <div className="modal-footer">
                            {detailReq.status === 'pending' && (
                                <>
                                    <button className="btn btn-primary" onClick={() => { handleApprove(detailReq); setDetailReq(null); }}>
                                        ✅ {t('approve')}
                                    </button>
                                    <button className="btn btn-danger" onClick={() => { setDetailReq(null); openRejectModal(detailReq); }}>
                                        ❌ {t('reject')}
                                    </button>
                                </>
                            )}
                            <button className="btn btn-secondary" onClick={() => setDetailReq(null)}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
