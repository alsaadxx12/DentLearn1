import { useI18n } from '../I18nContext';

interface Props {
    title: string;
    subtitle?: string;
}

export default function Header({ title, subtitle }: Props) {
    const { t } = useI18n();

    return (
        <header className="header">
            <div className="header-right">
                <h1>{title}</h1>
                {subtitle && <p className="header-subtitle">{subtitle}</p>}
            </div>
            <div className="header-left">
                <button className="header-btn" title={t('notifications')}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                    <span className="header-notif-badge">3</span>
                </button>
                <div className="header-avatar">
                    <span>A</span>
                    <span className="header-avatar-status" />
                </div>
            </div>
        </header>
    );
}
