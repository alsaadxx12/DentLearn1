import { useI18n } from '../I18nContext';

interface Props {
    activePage: string;
    onNavigate: (page: string) => void;
    collapsed: boolean;
    onToggle: () => void;
    onLogout?: () => void;
}

export default function Sidebar({ activePage, onNavigate, collapsed, onToggle, onLogout }: Props) {
    const { t, lang, setLang } = useI18n();

    const menuItems = [
        {
            section: t('main'), items: [
                { id: 'dashboard', label: t('dashboard'), icon: '📊' },
            ]
        },
        {
            section: t('content'), items: [
                { id: 'courses', label: t('courses'), icon: '🎓' },
                { id: 'categories', label: t('categories'), icon: '📁' },
                { id: 'ads', label: t('ads'), icon: '📢' },
            ]
        },
        {
            section: t('usersSection'), items: [
                { id: 'users', label: t('users'), icon: '👥' },
                { id: 'wallet', label: t('wallet'), icon: '💰' },
            ]
        },
        {
            section: t('supportSection'), items: [
                { id: 'support', label: t('support'), icon: '💬' },
            ]
        },
    ];

    return (
        <>
            <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
                {/* Logo - centered, icon on top, name below */}
                <div className="sidebar-brand" onClick={() => onNavigate('dashboard')}>
                    <div className="sidebar-logo-icon">🦷</div>
                    {!collapsed && <h2 className="sidebar-logo-name">{t('appName')}</h2>}
                </div>

                {/* Navigation */}
                <nav className="sidebar-nav">
                    {menuItems.map(section => (
                        <div className="sidebar-section" key={section.section}>
                            {!collapsed && <div className="sidebar-section-label">{section.section}</div>}
                            {collapsed && <div className="sidebar-section-divider" />}
                            {section.items.map(item => (
                                <button
                                    key={item.id}
                                    className={`sidebar-item ${activePage === item.id ? 'active' : ''}`}
                                    onClick={() => onNavigate(item.id)}
                                    title={collapsed ? item.label : undefined}
                                >
                                    <span className="sidebar-item-icon">{item.icon}</span>
                                    {!collapsed && <span className="sidebar-item-label">{item.label}</span>}
                                    {activePage === item.id && !collapsed && <span className="sidebar-item-active-dot" />}
                                </button>
                            ))}
                        </div>
                    ))}
                </nav>

                {/* Footer */}
                <div className="sidebar-footer">
                    <button className="sidebar-footer-btn lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
                        <span className="sidebar-footer-btn-icon">🌐</span>
                        {!collapsed && <span>{lang === 'ar' ? 'English' : 'العربية'}</span>}
                    </button>
                    {onLogout && (
                        <button className="sidebar-footer-btn logout" onClick={onLogout}>
                            <span className="sidebar-footer-btn-icon">🚪</span>
                            {!collapsed && <span>{t('logout')}</span>}
                        </button>
                    )}
                </div>
            </aside>

            {/* Toggle button - always outside sidebar */}
            <button
                className={`sidebar-collapse-btn ${collapsed ? 'is-collapsed' : ''}`}
                onClick={onToggle}
                title={collapsed ? 'Expand' : 'Collapse'}
            >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>
        </>
    );
}
