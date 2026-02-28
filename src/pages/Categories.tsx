import { useEffect, useState } from 'react';
import Header from '../components/Header';
import { addCategory as fbAddCategory, deleteCategory as fbDeleteCategory, updateCategory as fbUpdateCategory, subscribeCourses } from '../firestore';
import { useI18n } from '../I18nContext';
import type { Category } from '../types';
import { uploadImage } from '../utils';

interface Props {
    categories: Category[];
}

export default function Categories({ categories }: Props) {
    const { t } = useI18n();
    const [showModal, setShowModal] = useState(false);
    const [editCat, setEditCat] = useState<Category | null>(null);
    const [form, setForm] = useState({ name: '', nameEn: '', image: '' });
    const [courses, setCourses] = useState<any[]>([]);

    // Subscribe to courses to get real-time count per category
    useEffect(() => {
        const unsub = subscribeCourses((data) => setCourses(data));
        return () => unsub();
    }, []);

    // Count courses per category (by category ID or name)
    const getCourseCount = (cat: Category) => {
        return courses.filter(c =>
            c.category === cat.id || c.category === cat.name || c.category === cat.nameEn
        ).length;
    };

    const handleSave = async () => {
        if (!form.name) return;
        const data = {
            name: form.name,
            nameEn: form.nameEn,
            image: form.image,
            courseCount: editCat?.courseCount || 0,
        };
        if (editCat) {
            await fbUpdateCategory(editCat.id, data);
        } else {
            await fbAddCategory(data);
        }
        closeModal();
    };

    const closeModal = () => {
        setShowModal(false);
        setEditCat(null);
        setForm({ name: '', nameEn: '', image: '' });
    };

    const openEdit = (cat: Category) => {
        setEditCat(cat);
        setForm({ name: cat.name, nameEn: cat.nameEn, image: cat.image || '' });
        setShowModal(true);
    };

    const handleDelete = async (id: string) => {
        await fbDeleteCategory(id);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = await uploadImage(file, 'categories');
            setForm({ ...form, image: url });
        }
    };

    return (
        <>
            <Header title={t('manageSpecializations')} subtitle={`${categories.length} ${t('specialization')}`} />
            <div className="page-content">
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
                    <button className="btn btn-primary" onClick={() => setShowModal(true)}>➕ {t('addSpecialization')}</button>
                </div>

                {categories.length === 0 ? (
                    <div className="card">
                        <div className="empty-state">
                            <div className="icon">📁</div>
                            <h3>{t('noCategories')}</h3>
                            <p>{t('createCategoriesHint')}</p>
                            <button className="btn btn-primary" onClick={() => setShowModal(true)}>➕ {t('addSpecialization')}</button>
                        </div>
                    </div>
                ) : (
                    <div className="grid-3">
                        {categories.map(cat => {
                            const count = getCourseCount(cat);
                            return (
                                <div className="card" key={cat.id} style={{ textAlign: 'center', cursor: 'pointer', padding: 0, overflow: 'hidden', transition: 'transform 0.2s, box-shadow 0.2s' }}
                                    onClick={() => openEdit(cat)}
                                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.12)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                                >
                                    {cat.image ? (
                                        <div style={{ width: '100%', height: 160, overflow: 'hidden', position: 'relative', background: '#f0f0f0' }}>
                                            <img
                                                src={cat.image}
                                                alt={cat.name}
                                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                                loading="eager"
                                            />
                                        </div>
                                    ) : (
                                        <div style={{ width: '100%', height: 160, background: 'linear-gradient(135deg, #00B894, #55E6C1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48 }}>📁</div>
                                    )}
                                    <div style={{ padding: '16px 18px' }}>
                                        <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 4 }}>{cat.name}</h3>
                                        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>{cat.nameEn}</p>
                                        <span className={`badge ${count > 0 ? 'badge-success' : 'badge-info'}`} style={{ fontSize: 13, padding: '5px 14px' }}>
                                            {count} {t('course')}
                                        </span>
                                        <div style={{ marginTop: 14, display: 'flex', gap: 8, justifyContent: 'center' }}>
                                            <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); openEdit(cat); }}>✏️</button>
                                            <button className="btn btn-danger btn-sm" onClick={(e) => { e.stopPropagation(); handleDelete(cat.id); }}>🗑️</button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {showModal && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editCat ? `✏️ ${t('editSpecialization')}` : `➕ ${t('addNewSpecialization')}`}</h2>
                            <button className="modal-close" onClick={closeModal}>✕</button>
                        </div>
                        <div className="modal-body">
                            <div className="form-group">
                                <label className="form-label">{t('nameAr')} *</label>
                                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="طب الأسنان العام" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('nameEn')}</label>
                                <input className="form-input" value={form.nameEn} onChange={e => setForm({ ...form, nameEn: e.target.value })} placeholder="General Dentistry" style={{ direction: 'ltr' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('categoryImage')}</label>
                                <div onClick={() => document.getElementById('cat-image-input')?.click()}
                                    style={{ border: '2px dashed var(--border)', borderRadius: 'var(--radius-md)', padding: form.image ? '8px' : '30px 20px', textAlign: 'center', cursor: 'pointer', background: 'var(--bg)', transition: 'all 0.2s' }}
                                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.background = 'var(--primary-bg)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg)'; }}>
                                    {form.image ? (
                                        <img src={form.image} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8 }} />
                                    ) : (
                                        <>
                                            <div style={{ fontSize: 36, marginBottom: 8 }}>📷</div>
                                            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>{t('clickToUpload')}</div>
                                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{t('fileTypes')}</div>
                                        </>
                                    )}
                                </div>
                                <input id="cat-image-input" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
                                {form.image && <button className="btn btn-danger btn-sm" style={{ marginTop: 8 }} onClick={() => setForm({ ...form, image: '' })}>🗑️ {t('removeImage')}</button>}
                            </div>
                        </div>
                        <div className="modal-footer" style={{ position: 'sticky', bottom: 0, background: 'var(--bg-card)', zIndex: 10, boxShadow: '0 -4px 12px rgba(0,0,0,0.06)' }}>
                            <button className="btn btn-primary" onClick={handleSave}>{editCat ? `💾 ${t('save')}` : `➕ ${t('addSpecialization')}`}</button>
                            <button className="btn btn-secondary" onClick={closeModal}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
