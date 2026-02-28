import { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header';
import { addAd as fbAdd, deleteAd as fbDelete, updateAd as fbUpdate, subscribeAds } from '../firestore';
import { useI18n } from '../I18nContext';
import { uploadImage } from '../utils';

interface Ad {
    id: string;
    title: string;
    subtitle: string;
    image: string;
    isActive: boolean;
    linkUrl?: string;
    priority?: number;
    createdAt?: any;
}

type AdFilter = 'all' | 'active' | 'inactive';

export default function Ads() {
    const { t } = useI18n();
    const [ads, setAds] = useState<Ad[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [editAd, setEditAd] = useState<Ad | null>(null);
    const [form, setForm] = useState({ title: '', subtitle: '', image: '', linkUrl: '', priority: 0 });
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
    const [filter, setFilter] = useState<AdFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [previewAd, setPreviewAd] = useState<Ad | null>(null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        const unsub = subscribeAds((data) => setAds(data));
        return () => unsub();
    }, []);

    // Stats
    const stats = useMemo(() => ({
        total: ads.length,
        active: ads.filter(a => a.isActive).length,
        inactive: ads.filter(a => !a.isActive).length,
    }), [ads]);

    // Filter + search
    const filteredAds = useMemo(() => {
        let result = ads;
        if (filter === 'active') result = result.filter(a => a.isActive);
        else if (filter === 'inactive') result = result.filter(a => !a.isActive);
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(a => a.title.toLowerCase().includes(q) || a.subtitle?.toLowerCase().includes(q));
        }
        return result;
    }, [ads, filter, searchQuery]);

    const handleSave = async () => {
        if (!form.title) return;
        const data = {
            title: form.title,
            subtitle: form.subtitle,
            image: form.image,
            isActive: editAd?.isActive ?? true,
            linkUrl: form.linkUrl,
            priority: form.priority,
        };
        if (editAd) { await fbUpdate(editAd.id, data); } else { await fbAdd(data); }
        closeModal();
    };

    const closeModal = () => {
        setShowModal(false);
        setEditAd(null);
        setForm({ title: '', subtitle: '', image: '', linkUrl: '', priority: 0 });
    };

    const openEdit = (ad: Ad) => {
        setEditAd(ad);
        setForm({ title: ad.title, subtitle: ad.subtitle, image: ad.image || '', linkUrl: ad.linkUrl || '', priority: ad.priority || 0 });
        setShowModal(true);
    };

    const toggleActive = async (ad: Ad) => { await fbUpdate(ad.id, { isActive: !ad.isActive }); };

    const handleDelete = async (id: string) => {
        await fbDelete(id);
        setDeleteConfirmId(null);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setUploading(true);
            const url = await uploadImage(file, 'ads');
            setForm({ ...form, image: url });
            setUploading(false);
        }
    };

    const duplicateAd = async (ad: Ad) => {
        await fbAdd({
            title: ad.title + ` (${t('copyLabel')})`,
            subtitle: ad.subtitle,
            image: ad.image,
            isActive: false,
            linkUrl: ad.linkUrl || '',
            priority: ad.priority || 0,
        });
    };

    const formatDate = (d: any) => {
        if (!d) return '-';
        const date = d.toDate ? d.toDate() : new Date(d);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        return `${day}/${month}`;
    };

    const filters: { key: AdFilter; label: string; icon: string; count: number }[] = [
        { key: 'all', label: t('all'), icon: '📢', count: stats.total },
        { key: 'active', label: t('active'), icon: '✅', count: stats.active },
        { key: 'inactive', label: t('inactive'), icon: '⏸️', count: stats.inactive },
    ];

    return (
        <>
            <Header title={t('manageAds')} subtitle={`${ads.length} ${t('ad')}`} />
            <div className="page-content">

                {/* ===== Stats ===== */}
                <div className="ads-stats">
                    <div className="ads-stat-card" style={{ borderLeft: '4px solid var(--primary)' }}>
                        <div className="ads-stat-icon" style={{ background: 'var(--primary-bg)', color: 'var(--primary)' }}>📢</div>
                        <div className="ads-stat-info">
                            <div className="ads-stat-value">{stats.total}</div>
                            <div className="ads-stat-label">{t('totalAds')}</div>
                        </div>
                    </div>
                    <div className="ads-stat-card" style={{ borderLeft: '4px solid #10B981' }}>
                        <div className="ads-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10B981' }}>✅</div>
                        <div className="ads-stat-info">
                            <div className="ads-stat-value" style={{ color: '#10B981' }}>{stats.active}</div>
                            <div className="ads-stat-label">{t('activeAds')}</div>
                        </div>
                    </div>
                    <div className="ads-stat-card" style={{ borderLeft: '4px solid #F59E0B' }}>
                        <div className="ads-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#F59E0B' }}>⏸️</div>
                        <div className="ads-stat-info">
                            <div className="ads-stat-value" style={{ color: '#F59E0B' }}>{stats.inactive}</div>
                            <div className="ads-stat-label">{t('inactiveAds')}</div>
                        </div>
                    </div>
                </div>

                {/* ===== Toolbar ===== */}
                <div className="ads-toolbar">
                    <div className="ads-search">
                        <input placeholder={t('searchAds')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                        <span className="ads-search-icon">🔍</span>
                    </div>
                    <button className="courses-add-btn" onClick={() => setShowModal(true)}>
                        ➕ {t('addAd')}
                    </button>
                </div>

                {/* ===== Filters ===== */}
                <div className="ads-filters">
                    {filters.map(f => (
                        <button key={f.key}
                            className={`ads-filter-btn ${filter === f.key ? 'active' : ''}`}
                            onClick={() => setFilter(f.key)}>
                            <span>{f.icon}</span> {f.label}
                            <span className="ads-filter-count">{f.count}</span>
                        </button>
                    ))}
                </div>

                {/* ===== Ad Cards ===== */}
                {filteredAds.length === 0 ? (
                    <div className="ads-empty">
                        <div className="ads-empty-icon">📢</div>
                        <h3>{searchQuery ? t('noResults') : t('noAds')}</h3>
                        <p>{searchQuery ? '' : t('addAdsHint')}</p>
                        {!searchQuery && (
                            <button className="courses-add-btn" style={{ margin: '16px auto 0' }} onClick={() => setShowModal(true)}>
                                ➕ {t('addAd')}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="ads-grid">
                        {filteredAds.map((ad, idx) => (
                            <div key={ad.id}
                                className={`ad-card ${!ad.isActive ? 'inactive' : ''}`}
                                style={{ animationDelay: `${idx * 0.05}s` }}>

                                {/* Image */}
                                <div className="ad-card-image-wrapper">
                                    {ad.image ? (
                                        <img src={ad.image} alt={ad.title} className="ad-card-image" loading="lazy" />
                                    ) : (
                                        <div className="ad-card-no-image">📷</div>
                                    )}
                                    {/* Overlay badges */}
                                    <div className="ad-card-overlay">
                                        <span className={`ad-card-status ${ad.isActive ? 'active' : 'inactive'}`}>
                                            {ad.isActive ? `✅ ${t('active')}` : `⏸️ ${t('inactive')}`}
                                        </span>
                                        {ad.priority !== undefined && ad.priority > 0 && (
                                            <span className="ad-card-priority">⭐ {ad.priority}</span>
                                        )}
                                    </div>
                                    {/* Quick action on hover */}
                                    <div className="ad-card-hover-actions">
                                        <button onClick={() => setPreviewAd(ad)} title={t('preview')}>👁️</button>
                                        <button onClick={() => openEdit(ad)} title={t('editAd')}>✏️</button>
                                        <button onClick={() => duplicateAd(ad)} title={t('copy')}>📋</button>
                                    </div>
                                </div>

                                {/* Body */}
                                <div className="ad-card-body">
                                    <h3 className="ad-card-title">{ad.title}</h3>
                                    {ad.subtitle && <p className="ad-card-subtitle">{ad.subtitle}</p>}
                                    {ad.linkUrl && (
                                        <div className="ad-card-link">
                                            🔗 <span>{ad.linkUrl}</span>
                                        </div>
                                    )}
                                    <div className="ad-card-meta">
                                        <span>📅 {formatDate(ad.createdAt)}</span>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="ad-card-actions">
                                    <button className={`ad-action-btn ${ad.isActive ? 'pause' : 'play'}`}
                                        onClick={() => toggleActive(ad)}>
                                        {ad.isActive ? '⏸️' : '▶️'}
                                    </button>
                                    <button className="ad-action-btn edit" onClick={() => openEdit(ad)}>✏️</button>
                                    <button className="ad-action-btn copy" onClick={() => duplicateAd(ad)}>📋</button>
                                    <button className="ad-action-btn delete" onClick={() => setDeleteConfirmId(ad.id)}>🗑️</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ===== Add/Edit Modal ===== */}
            {showModal && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
                        <div className="modal-header">
                            <h2>{editAd ? `✏️ ${t('editAd')}` : `➕ ${t('addNewAd')}`}</h2>
                            <button className="modal-close" onClick={closeModal}>✕</button>
                        </div>
                        <div className="modal-body">
                            <div className="form-group">
                                <label className="form-label">{t('adTitle')} *</label>
                                <input className="form-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('adDescription')}</label>
                                <textarea className="form-textarea" value={form.subtitle} onChange={e => setForm({ ...form, subtitle: e.target.value })}
                                    rows={2} style={{ textAlign: 'right' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">🔗 {t('adLinkOptional')}</label>
                                <input className="form-input" value={form.linkUrl} onChange={e => setForm({ ...form, linkUrl: e.target.value })}
                                    placeholder="https://..." style={{ direction: 'ltr' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">⭐ {t('priorityLabel')}</label>
                                <input className="form-input" type="number" min="0" max="99" value={form.priority}
                                    onChange={e => setForm({ ...form, priority: parseInt(e.target.value) || 0 })}
                                    style={{ maxWidth: 120 }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('adImage')}</label>
                                <div onClick={() => document.getElementById('ad-image-input')?.click()}
                                    className="ad-image-upload">
                                    {uploading ? (
                                        <div className="ad-image-uploading">
                                            <div className="ad-upload-spinner" />
                                            <span>جاري الرفع...</span>
                                        </div>
                                    ) : form.image ? (
                                        <img src={form.image} alt="" style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 12 }} />
                                    ) : (
                                        <>
                                            <div style={{ fontSize: 40, marginBottom: 8 }}>📷</div>
                                            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>{t('clickToUpload')}</div>
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{t('fileTypes')}</div>
                                        </>
                                    )}
                                </div>
                                <input id="ad-image-input" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
                                {form.image && (
                                    <button className="btn btn-danger btn-sm" style={{ marginTop: 8 }}
                                        onClick={() => setForm({ ...form, image: '' })}>
                                        🗑️ {t('removeImage')}
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="modal-footer" style={{ position: 'sticky', bottom: 0, background: 'var(--bg-card)', zIndex: 10, boxShadow: '0 -4px 12px rgba(0,0,0,0.06)' }}>
                            <button className="btn btn-primary" onClick={handleSave}>
                                {editAd ? `💾 ${t('save')}` : `➕ ${t('addAd')}`}
                            </button>
                            <button className="btn btn-secondary" onClick={closeModal}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Preview Modal ===== */}
            {previewAd && (
                <div className="modal-overlay" onClick={() => setPreviewAd(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600, padding: 0, overflow: 'hidden' }}>
                        {previewAd.image && (
                            <img src={previewAd.image} alt={previewAd.title}
                                style={{ width: '100%', height: 260, objectFit: 'cover' }} />
                        )}
                        <div style={{ padding: 24 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                                <span className={`ad-card-status ${previewAd.isActive ? 'active' : 'inactive'}`} style={{ fontSize: 13 }}>
                                    {previewAd.isActive ? `✅ ${t('active')}` : `⏸️ ${t('inactive')}`}
                                </span>
                                {previewAd.priority !== undefined && previewAd.priority > 0 && (
                                    <span className="ad-card-priority" style={{ fontSize: 13 }}>⭐ {t('priority')} {previewAd.priority}</span>
                                )}
                            </div>
                            <h2 style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>{previewAd.title}</h2>
                            {previewAd.subtitle && <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 12 }}>{previewAd.subtitle}</p>}
                            {previewAd.linkUrl && (
                                <a href={previewAd.linkUrl} target="_blank" rel="noreferrer"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--primary)', fontWeight: 700, fontSize: 14 }}>
                                    🔗 {previewAd.linkUrl}
                                </a>
                            )}
                        </div>
                        <div style={{ padding: '12px 24px 20px', display: 'flex', gap: 8, justifyContent: 'flex-end', borderTop: '1px solid var(--border)' }}>
                            <button className="btn btn-primary" onClick={() => { setPreviewAd(null); openEdit(previewAd); }}>✏️ {t('editAd')}</button>
                            <button className="btn btn-secondary" onClick={() => setPreviewAd(null)}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== Delete Confirm Modal ===== */}
            {deleteConfirmId && (
                <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
                        <div className="modal-header" style={{ borderBottom: 'none' }}>
                            <h2>🗑️ {t('delete')}</h2>
                            <button className="modal-close" onClick={() => setDeleteConfirmId(null)}>✕</button>
                        </div>
                        <div className="modal-body" style={{ textAlign: 'center', paddingBottom: 8 }}>
                            <div style={{
                                width: 72, height: 72, borderRadius: '50%', margin: '0 auto 16px',
                                background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center',
                                justifyContent: 'center', fontSize: 32,
                            }}>⚠️</div>
                            <p style={{ fontSize: 15, fontWeight: 600 }}>{t('confirmDelete')}</p>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{t('cannotUndo')}</p>
                        </div>
                        <div className="modal-footer" style={{ justifyContent: 'center', gap: 12 }}>
                            <button className="btn btn-danger" onClick={() => handleDelete(deleteConfirmId)} style={{ minWidth: 120 }}>
                                🗑️ {t('delete')}
                            </button>
                            <button className="btn btn-secondary" onClick={() => setDeleteConfirmId(null)} style={{ minWidth: 100 }}>
                                {t('cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
