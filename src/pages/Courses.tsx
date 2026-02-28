import { useEffect, useMemo, useRef, useState } from 'react';
import Header from '../components/Header';
import { addCourse as fbAdd, deleteCourse as fbDelete, updateCourse as fbUpdate, subscribeCourses } from '../firestore';
import { useI18n } from '../I18nContext';
import type { Category } from '../types';
import { deleteFileByUrl, formatETA, formatFileSize, uploadImage, uploadVideo, type UploadProgressInfo } from '../utils';

interface VideoItem {
    title: string;
    url: string;
    order: number;
}

interface Course {
    id: string;
    title: string;
    titleEn: string;
    instructor: string;
    purchasePrice: number;
    sellingPrice: number;
    discount: number;
    category: string;
    level: string;
    studentsCount: number;
    rating: number;
    image: string;
    isActive: boolean;
    description: string;
    videos?: VideoItem[];
}

interface Props {
    categories: Category[];
}

type FilterType = 'all' | 'active' | 'inactive' | 'discounted';

export default function Courses({ categories = [] }: Props) {
    const { t } = useI18n();
    const [courses, setCourses] = useState<Course[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [editCourse, setEditCourse] = useState<Course | null>(null);
    const [discountCourseId, setDiscountCourseId] = useState<string | null>(null);
    const [discountValue, setDiscountValue] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState<FilterType>('all');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [form, setForm] = useState({
        title: '', titleEn: '', instructor: '', purchasePrice: '', sellingPrice: '',
        category: '', level: 'مبتدئ', image: '', description: '',
    });

    // Video modal state
    const [videoCourse, setVideoCourse] = useState<Course | null>(null);
    const [videoList, setVideoList] = useState<VideoItem[]>([]);
    const [uploadInfo, setUploadInfo] = useState<UploadProgressInfo | null>(null);
    const cancelUploadRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        const unsub = subscribeCourses((data) => setCourses(data));
        return () => unsub();
    }, []);

    // Computed values
    const stats = useMemo(() => {
        const activeCourses = courses.filter(c => c.isActive).length;
        const inactiveCourses = courses.filter(c => !c.isActive).length;
        const discountedCourses = courses.filter(c => (c.discount || 0) > 0).length;
        const totalValue = courses.reduce((sum, c) => sum + (c.sellingPrice || 0), 0);
        return { activeCourses, inactiveCourses, discountedCourses, totalValue };
    }, [courses]);

    const filteredCourses = useMemo(() => {
        let result = courses;

        // Apply filter
        if (activeFilter === 'active') result = result.filter(c => c.isActive);
        else if (activeFilter === 'inactive') result = result.filter(c => !c.isActive);
        else if (activeFilter === 'discounted') result = result.filter(c => (c.discount || 0) > 0);

        // Apply search
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter(c =>
                c.title?.toLowerCase().includes(q) ||
                c.titleEn?.toLowerCase().includes(q) ||
                c.instructor?.toLowerCase().includes(q) ||
                c.category?.toLowerCase().includes(q)
            );
        }

        return result;
    }, [courses, activeFilter, searchQuery]);

    const handleSave = async () => {
        if (!form.title || !form.instructor || !form.sellingPrice) return;
        const data = {
            title: form.title,
            titleEn: form.titleEn,
            instructor: form.instructor,
            purchasePrice: Number(form.purchasePrice.replace(/,/g, '')) || 0,
            sellingPrice: Number(form.sellingPrice.replace(/,/g, '')),
            discount: editCourse?.discount || 0,
            category: form.category,
            level: form.level,
            studentsCount: editCourse?.studentsCount || 0,
            rating: editCourse?.rating || 0,
            image: form.image,
            isActive: editCourse?.isActive ?? true,
            description: form.description,
        };
        if (editCourse) {
            await fbUpdate(editCourse.id, data);
        } else {
            await fbAdd(data);
        }
        closeModal();
    };

    const closeModal = () => {
        setShowModal(false);
        setEditCourse(null);
        setForm({ title: '', titleEn: '', instructor: '', purchasePrice: '', sellingPrice: '', category: '', level: 'مبتدئ', image: '', description: '' });
    };

    const openEdit = (course: Course) => {
        setEditCourse(course);
        setForm({
            title: course.title,
            titleEn: course.titleEn || '',
            instructor: course.instructor,
            purchasePrice: course.purchasePrice?.toLocaleString() || '',
            sellingPrice: course.sellingPrice?.toLocaleString() || '',
            category: course.category,
            level: course.level,
            image: course.image,
            description: course.description || '',
        });
        setShowModal(true);
    };

    const handleDelete = async (id: string) => {
        await fbDelete(id);
    };

    const applyDiscount = async (id: string) => {
        const val = Number(discountValue);
        if (!val || val < 0 || val > 100) return;
        await fbUpdate(id, { discount: val });
        setDiscountCourseId(null);
        setDiscountValue('');
    };

    const removeDiscount = async (id: string) => {
        await fbUpdate(id, { discount: 0 });
    };

    const getFinalPrice = (course: Course) => {
        return (course.discount || 0) > 0 ? Math.round(course.sellingPrice * (1 - course.discount / 100)) : course.sellingPrice;
    };

    const getCategoryDisplay = (catName: string) => {
        const cat = categories.find(c => c.name === catName);
        return cat ? { ar: cat.name, en: cat.nameEn } : { ar: catName, en: '' };
    };

    const toggleCourseStatus = async (course: Course) => {
        await fbUpdate(course.id, { isActive: !course.isActive });
    };

    // ============ Video management ============
    const openVideoModal = (course: Course) => {
        setVideoCourse(course);
        setVideoList([...(course.videos || [])].sort((a, b) => a.order - b.order));
    };

    const closeVideoModal = () => {
        if (cancelUploadRef.current) cancelUploadRef.current();
        setVideoCourse(null);
        setVideoList([]);
        setUploadInfo(null);
        cancelUploadRef.current = null;
    };

    const handleVideoUpload = async (file: File) => {
        if (!videoCourse) return;
        setUploadInfo({ percent: 0, bytesTransferred: 0, totalBytes: file.size, speedMBps: 0, etaSeconds: 0 });
        try {
            const { promise, cancel } = uploadVideo(file, `videos/${videoCourse.id}`, (info) => setUploadInfo(info));
            cancelUploadRef.current = cancel;
            const url = await promise;
            const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ');
            const newVideo: VideoItem = {
                title: `${t('lesson')} ${videoList.length + 1} - ${baseName}`,
                url,
                order: videoList.length + 1,
            };
            const updated = [...videoList, newVideo];
            setVideoList(updated);
            await fbUpdate(videoCourse.id, { videos: updated });
            setUploadInfo(null);
            cancelUploadRef.current = null;
        } catch {
            setUploadInfo(null);
            cancelUploadRef.current = null;
        }
    };

    const cancelUpload = () => {
        if (cancelUploadRef.current) cancelUploadRef.current();
        setUploadInfo(null);
        cancelUploadRef.current = null;
    };

    const updateVideoTitle = (idx: number, title: string) => {
        const updated = [...videoList];
        updated[idx] = { ...updated[idx], title };
        setVideoList(updated);
    };

    const saveVideoTitles = async () => {
        if (!videoCourse) return;
        await fbUpdate(videoCourse.id, { videos: videoList });
    };

    const moveVideo = async (idx: number, dir: 'up' | 'down') => {
        if ((dir === 'up' && idx === 0) || (dir === 'down' && idx === videoList.length - 1)) return;
        const updated = [...videoList];
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        [updated[idx], updated[swapIdx]] = [updated[swapIdx], updated[idx]];
        updated.forEach((v, i) => { v.order = i + 1; });
        setVideoList(updated);
        await fbUpdate(videoCourse!.id, { videos: updated });
    };

    const removeVideo = async (idx: number) => {
        const removed = videoList[idx];
        const updated = videoList.filter((_, i) => i !== idx);
        updated.forEach((v, i) => { v.order = i + 1; });
        setVideoList(updated);
        if (videoCourse) await fbUpdate(videoCourse.id, { videos: updated });
        if (removed?.url) await deleteFileByUrl(removed.url);
    };

    // ============ Render course card ============
    const renderCourseCard = (course: Course) => {
        const catDisplay = getCategoryDisplay(course.category);
        const finalPrice = getFinalPrice(course);
        const hasDiscount = (course.discount || 0) > 0;
        const videoCount = course.videos?.length || 0;

        return (
            <div key={course.id} className={`course-card ${viewMode === 'list' ? 'list-view' : ''}`}>
                {/* Image section */}
                <div className="course-card-image">
                    {course.image ? (
                        <img src={course.image} alt={course.title} loading="lazy" />
                    ) : (
                        <div className="course-card-image-placeholder">🎓</div>
                    )}

                    {/* Badges */}
                    <div className="course-card-badges">
                        <span className={`course-card-badge ${course.isActive ? 'status-active' : 'status-inactive'}`}>
                            {course.isActive ? `✓ ${t('active')}` : `✕ ${t('inactive')}`}
                        </span>
                        <span className="course-card-badge level-badge">{course.level}</span>
                    </div>

                    {hasDiscount && (
                        <div className="course-card-badges-left">
                            <span className="course-card-badge discount-badge">🏷️ {course.discount}%</span>
                        </div>
                    )}

                    {/* Hover overlay with actions */}
                    <div className="course-card-overlay">
                        <div className="course-card-overlay-actions">
                            <button className="course-card-overlay-btn" onClick={() => openEdit(course)} title={t('edit')}>✏️</button>
                            <button className="course-card-overlay-btn" onClick={() => openVideoModal(course)} title={t('videos')}>🎬</button>
                            <button className="course-card-overlay-btn" onClick={() => toggleCourseStatus(course)} title={t('toggleStatus')}>
                                {course.isActive ? '⏸️' : '▶️'}
                            </button>
                            <button className="course-card-overlay-btn danger" onClick={() => handleDelete(course.id)} title={t('delete')}>🗑️</button>
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div className="course-card-body">
                    {/* Category tag */}
                    {(catDisplay.ar || catDisplay.en) && (
                        <div className="course-card-category">
                            📚 {catDisplay.ar}{catDisplay.en ? ` · ${catDisplay.en}` : ''}
                        </div>
                    )}

                    {/* Title */}
                    <div className="course-card-title">{course.title}</div>
                    {course.titleEn && <div className="course-card-title-en">{course.titleEn}</div>}

                    {/* Instructor */}
                    <div className="course-card-instructor">
                        <span className="course-card-instructor-icon">👨‍🏫</span>
                        {course.instructor}
                    </div>

                    {/* Meta: lessons, students */}
                    <div className="course-card-meta">
                        <div className="course-card-meta-item">
                            <span className="course-card-meta-icon">🎬</span>
                            {videoCount > 0 ? `${videoCount} ${t('videos')}` : t('noLessons')}
                        </div>
                        {(course.studentsCount || 0) > 0 && (
                            <div className="course-card-meta-item">
                                <span className="course-card-meta-icon">👥</span>
                                {course.studentsCount}
                            </div>
                        )}
                        {(course.rating || 0) > 0 && (
                            <div className="course-card-meta-item">
                                <span className="course-card-meta-icon">⭐</span>
                                {course.rating}
                            </div>
                        )}
                    </div>

                    {/* Footer: Price + quick actions */}
                    <div className="course-card-footer">
                        <div className="course-card-price">
                            <div className="course-card-price-current">
                                {(finalPrice || 0).toLocaleString()} {t('iqd')}
                            </div>
                            {hasDiscount && (
                                <div className="course-card-price-original">
                                    {(course.sellingPrice || 0).toLocaleString()} {t('iqd')}
                                </div>
                            )}
                            {(course.purchasePrice || 0) > 0 && (
                                <div className="course-card-price-purchase">
                                    {t('purchasePrice')}: {course.purchasePrice.toLocaleString()}
                                </div>
                            )}
                        </div>

                        <div className="course-card-actions">
                            {/* Discount button */}
                            {discountCourseId === course.id ? (
                                <div className="course-card-discount-edit">
                                    <input
                                        value={discountValue}
                                        onChange={e => {
                                            const v = e.target.value.replace(/[^\d]/g, '');
                                            if (Number(v) <= 100) setDiscountValue(v);
                                        }}
                                        placeholder="%"
                                        autoFocus
                                        onKeyDown={e => e.key === 'Enter' && applyDiscount(course.id)}
                                    />
                                    <button className="course-card-discount-btn confirm" onClick={() => applyDiscount(course.id)}>✓</button>
                                    <button className="course-card-discount-btn cancel" onClick={() => { setDiscountCourseId(null); setDiscountValue(''); }}>✕</button>
                                </div>
                            ) : (
                                <>
                                    {hasDiscount ? (
                                        <button className="course-card-action-btn danger" onClick={() => removeDiscount(course.id)} title={`${t('discount')} ✕`}>
                                            🏷️
                                        </button>
                                    ) : (
                                        <button className="course-card-action-btn" onClick={() => { setDiscountCourseId(course.id); setDiscountValue(''); }} title={t('discount')}>
                                            🏷️
                                        </button>
                                    )}
                                    <button className="course-card-action-btn" onClick={() => openVideoModal(course)} title={t('videos')}>
                                        🎬
                                        {videoCount > 0 && <span className="video-count">{videoCount}</span>}
                                    </button>
                                    <button className="course-card-action-btn" onClick={() => openEdit(course)} title={t('edit')}>
                                        ✏️
                                    </button>
                                    <button className="course-card-action-btn danger" onClick={() => handleDelete(course.id)} title={t('delete')}>
                                        🗑️
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            <Header title={t('manageCourses')} subtitle={`${courses.length} ${t('course')}`} />
            <div className="page-content">

                {/* Stats strip */}
                <div className="courses-stats">
                    <div className="courses-stat-card" style={{ borderLeft: '3px solid var(--primary)' }}>
                        <div className="courses-stat-icon" style={{ background: 'var(--primary-bg)', color: 'var(--primary)' }}>📚</div>
                        <div className="courses-stat-info">
                            <div className="courses-stat-value">{courses.length}</div>
                            <div className="courses-stat-label">{t('totalCourses')}</div>
                        </div>
                    </div>
                    <div className="courses-stat-card" style={{ borderLeft: '3px solid var(--primary-dark)' }}>
                        <div className="courses-stat-icon" style={{ background: 'var(--primary-bg)', color: 'var(--primary-dark)' }}>✅</div>
                        <div className="courses-stat-info">
                            <div className="courses-stat-value">{stats.activeCourses}</div>
                            <div className="courses-stat-label">{t('activeCourses')}</div>
                        </div>
                    </div>
                    <div className="courses-stat-card" style={{ borderLeft: '3px solid var(--warning)' }}>
                        <div className="courses-stat-icon" style={{ background: 'var(--warning-bg)', color: '#B7791F' }}>🏷️</div>
                        <div className="courses-stat-info">
                            <div className="courses-stat-value">{stats.discountedCourses}</div>
                            <div className="courses-stat-label">{t('discountedCourses')}</div>
                        </div>
                    </div>
                    <div className="courses-stat-card" style={{ borderLeft: '3px solid var(--accent)' }}>
                        <div className="courses-stat-icon" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>💰</div>
                        <div className="courses-stat-info">
                            <div className="courses-stat-value" style={{ fontSize: stats.totalValue > 999999 ? 16 : 20 }}>
                                {stats.totalValue.toLocaleString()}
                            </div>
                            <div className="courses-stat-label">{t('totalSellingValue')} ({t('iqd')})</div>
                        </div>
                    </div>
                </div>

                {/* Toolbar: Search + View toggle + Add button */}
                <div className="courses-toolbar">
                    <div className="courses-toolbar-right">
                        <div className="courses-search">
                            <input
                                placeholder={t('searchCourse')}
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                            />
                            <span className="courses-search-icon">🔍</span>
                        </div>
                    </div>
                    <div className="courses-toolbar-left">
                        <div className="courses-view-toggle">
                            <button
                                className={`courses-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                                onClick={() => setViewMode('grid')}
                                title={t('gridView')}
                            >⊞</button>
                            <button
                                className={`courses-view-btn ${viewMode === 'list' ? 'active' : ''}`}
                                onClick={() => setViewMode('list')}
                                title={t('listView')}
                            >☰</button>
                        </div>
                        <button className="courses-add-btn" onClick={() => setShowModal(true)}>
                            ➕ {t('addCourse')}
                        </button>
                    </div>
                </div>

                {/* Filter tabs */}
                <div className="courses-filters">
                    <button
                        className={`courses-filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
                        onClick={() => setActiveFilter('all')}
                    >
                        {t('allCourses')}
                        <span className="courses-filter-count">{courses.length}</span>
                    </button>
                    <button
                        className={`courses-filter-btn ${activeFilter === 'active' ? 'active' : ''}`}
                        onClick={() => setActiveFilter('active')}
                    >
                        ✅ {t('activeCourses')}
                        <span className="courses-filter-count">{stats.activeCourses}</span>
                    </button>
                    <button
                        className={`courses-filter-btn ${activeFilter === 'inactive' ? 'active' : ''}`}
                        onClick={() => setActiveFilter('inactive')}
                    >
                        ⏸️ {t('inactiveCourses')}
                        <span className="courses-filter-count">{stats.inactiveCourses}</span>
                    </button>
                    <button
                        className={`courses-filter-btn ${activeFilter === 'discounted' ? 'active' : ''}`}
                        onClick={() => setActiveFilter('discounted')}
                    >
                        🏷️ {t('discountedCourses')}
                        <span className="courses-filter-count">{stats.discountedCourses}</span>
                    </button>
                </div>

                {/* Courses grid / empty */}
                {filteredCourses.length === 0 ? (
                    <div className="courses-empty">
                        <div className="courses-empty-icon">🎓</div>
                        <h3>{searchQuery ? t('noData') : t('noCourses')}</h3>
                        <p>{searchQuery ? '' : t('startAddCourse')}</p>
                        {!searchQuery && (
                            <button className="courses-add-btn" style={{ margin: '0 auto' }} onClick={() => setShowModal(true)}>
                                ➕ {t('addCourse')}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className={`courses-grid ${viewMode === 'list' ? 'list-view' : ''}`}>
                        {filteredCourses.map(course => renderCourseCard(course))}
                    </div>
                )}
            </div>

            {/* ============ Add/Edit Course Modal ============ */}
            {showModal && (
                <div className="modal-overlay" onClick={closeModal}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560, maxHeight: '85vh', overflowY: 'auto' }}>
                        <div className="modal-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10 }}>
                            <h2>{editCourse ? `✏️ ${t('editCourse')}` : `➕ ${t('addNewCourseModal')}`}</h2>
                            <button className="modal-close" onClick={closeModal}>✕</button>
                        </div>
                        <div className="modal-body">
                            <div className="grid-2">
                                <div className="form-group">
                                    <label className="form-label">{t('courseTitle')} (عربي) *</label>
                                    <input className="form-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="عنوان الكورس بالعربي" style={{ textAlign: 'right' }} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">{t('courseTitle')} (English)</label>
                                    <input className="form-input" value={form.titleEn} onChange={e => setForm({ ...form, titleEn: e.target.value })} placeholder="Course title in English" style={{ textAlign: 'left' }} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('instructor')} *</label>
                                <input className="form-input" value={form.instructor} onChange={e => setForm({ ...form, instructor: e.target.value })} />
                            </div>
                            <div className="grid-2">
                                <div className="form-group">
                                    <label className="form-label">{t('sellingPrice')} *</label>
                                    <input className="form-input" value={form.sellingPrice} onChange={e => { const v = e.target.value.replace(/[^\d]/g, ''); setForm({ ...form, sellingPrice: v ? Number(v).toLocaleString() : '' }); }} placeholder="25,000" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">{t('purchasePrice')}</label>
                                    <input className="form-input" value={form.purchasePrice} onChange={e => { const v = e.target.value.replace(/[^\d]/g, ''); setForm({ ...form, purchasePrice: v ? Number(v).toLocaleString() : '' }); }} placeholder="15,000" />
                                </div>
                            </div>
                            <div className="grid-2">
                                <div className="form-group">
                                    <label className="form-label">{t('category')}</label>
                                    <select className="form-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                                        <option value="">{t('selectCategory')}</option>
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">{t('level')}</label>
                                    <select className="form-select" value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                                        <option value="مبتدئ">{t('beginner')}</option>
                                        <option value="متوسط">{t('intermediate')}</option>
                                        <option value="متقدم">{t('advanced')}</option>
                                    </select>
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('courseDescription')}</label>
                                <textarea className="form-textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('courseImage')}</label>
                                <div onClick={() => document.getElementById('course-image-input')?.click()}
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
                                <input id="course-image-input" type="file" accept="image/*" style={{ display: 'none' }}
                                    onChange={async e => { const file = e.target.files?.[0]; if (file) { const url = await uploadImage(file, 'courses'); setForm({ ...form, image: url }); } }} />
                                {form.image && <button className="btn btn-danger btn-sm" style={{ marginTop: 8 }} onClick={() => setForm({ ...form, image: '' })}>🗑️ {t('removeImage')}</button>}
                            </div>
                        </div>
                        <div className="modal-footer" style={{ position: 'sticky', bottom: 0, background: 'var(--bg-card)', zIndex: 10, boxShadow: '0 -4px 12px rgba(0,0,0,0.06)' }}>
                            <button className="btn btn-primary" onClick={handleSave}>{editCourse ? `💾 ${t('save')}` : `➕ ${t('addCourse')}`}</button>
                            <button className="btn btn-secondary" onClick={closeModal}>{t('cancel')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ============ Video Management Modal ============ */}
            {videoCourse && (
                <div className="modal-overlay" onClick={closeVideoModal}>
                    <div className="modal" style={{ maxWidth: 640, maxHeight: '85vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10 }}>
                            <div>
                                <h2>🎬 {t('manageVideos')}</h2>
                                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{videoCourse.title}</div>
                            </div>
                            <button className="modal-close" onClick={closeVideoModal}>✕</button>
                        </div>
                        <div className="modal-body" style={{ maxHeight: '55vh', overflowY: 'auto', scrollbarWidth: 'none' }}>
                            {videoList.length === 0 && uploadInfo === null ? (
                                <div className="empty-state" style={{ padding: 40 }}>
                                    <div className="icon">🎬</div>
                                    <h3>{t('noVideos')}</h3>
                                    <p style={{ color: 'var(--text-muted)' }}>{t('addVideosHint')}</p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {videoList.map((video, idx) => (
                                        <div key={idx} style={{
                                            display: 'flex', alignItems: 'center', gap: 10,
                                            padding: '12px 14px', borderRadius: 'var(--radius-md)',
                                            border: '1px solid var(--border)', background: 'var(--bg)',
                                        }}>
                                            <div style={{
                                                width: 32, height: 32, borderRadius: '50%',
                                                background: 'linear-gradient(135deg, var(--primary), var(--primary-light))',
                                                color: '#fff', fontWeight: 800, fontSize: 13,
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                                            }}>{idx + 1}</div>
                                            <input className="form-input" value={video.title}
                                                onChange={e => updateVideoTitle(idx, e.target.value)}
                                                onBlur={saveVideoTitles}
                                                style={{ flex: 1, padding: '6px 10px', fontSize: 13, fontWeight: 600 }}
                                                placeholder={t('videoTitle')} />
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                <button className="btn btn-secondary" onClick={() => moveVideo(idx, 'up')}
                                                    disabled={idx === 0}
                                                    style={{ padding: '2px 6px', fontSize: 11, opacity: idx === 0 ? 0.3 : 1 }}
                                                    title={t('moveUp')}>▲</button>
                                                <button className="btn btn-secondary" onClick={() => moveVideo(idx, 'down')}
                                                    disabled={idx === videoList.length - 1}
                                                    style={{ padding: '2px 6px', fontSize: 11, opacity: idx === videoList.length - 1 ? 0.3 : 1 }}
                                                    title={t('moveDown')}>▼</button>
                                            </div>
                                            <button className="btn btn-danger btn-sm" onClick={() => removeVideo(idx)}
                                                style={{ padding: '4px 8px', fontSize: 12 }}>🗑️</button>
                                        </div>
                                    ))}
                                    {uploadInfo !== null && (
                                        <div style={{
                                            padding: '16px', borderRadius: 'var(--radius-md)',
                                            border: '2px dashed var(--primary)', background: 'var(--primary-bg)',
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, fontWeight: 700 }}>
                                                <span>📤 {t('uploadProgress')}</span>
                                                <span style={{ color: 'var(--primary)', fontSize: 16, fontWeight: 900 }}>{uploadInfo.percent}%</span>
                                            </div>
                                            <div style={{ width: '100%', height: 8, borderRadius: 4, background: 'var(--border)', marginBottom: 10 }}>
                                                <div style={{
                                                    width: `${uploadInfo.percent}%`, height: '100%', borderRadius: 4,
                                                    background: 'linear-gradient(90deg, var(--primary), var(--primary-light))',
                                                    transition: 'width 0.3s'
                                                }} />
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', gap: 12, flexWrap: 'wrap' }}>
                                                <span>📦 {formatFileSize(uploadInfo.bytesTransferred)} / {formatFileSize(uploadInfo.totalBytes)}</span>
                                                <span>⚡ {uploadInfo.speedMBps} MB/s</span>
                                                <span>⏱️ {formatETA(uploadInfo.etaSeconds)}</span>
                                            </div>
                                            <button className="btn btn-danger btn-sm" onClick={cancelUpload} style={{ marginTop: 10, width: '100%', justifyContent: 'center' }}>
                                                ✕ {t('cancel')}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="modal-footer" style={{ position: 'sticky', bottom: 0, background: 'var(--bg-card)', zIndex: 10, boxShadow: '0 -4px 12px rgba(0,0,0,0.06)', flexWrap: 'wrap', gap: 8 }}>
                            <button className="btn btn-primary" onClick={() => document.getElementById('video-upload-input')?.click()}
                                disabled={uploadInfo !== null} style={{ opacity: uploadInfo !== null ? 0.5 : 1 }}>
                                {uploadInfo !== null ? `📤 ${t('uploading')}` : `🎬 ${t('addVideo')}`}
                            </button>
                            <input id="video-upload-input" type="file" accept="video/*" style={{ display: 'none' }}
                                onChange={e => { const f = e.target.files?.[0]; if (f) handleVideoUpload(f); e.target.value = ''; }} />
                            <button className="btn btn-secondary" onClick={closeVideoModal}>{t('cancel')}</button>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', width: '100%', textAlign: 'center' }}>
                                {videoList.length} {t('videos')}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
