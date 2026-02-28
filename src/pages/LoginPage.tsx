import { signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { auth } from '../firebase';
import { useI18n } from '../I18nContext';

export default function LoginPage() {
    const { t } = useI18n();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password) return;
        setLoading(true);
        setError('');
        try {
            await signInWithEmailAndPassword(auth, email, password);
        } catch {
            setError(t('loginError'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-bg-shapes">
                <div className="login-shape login-shape-1" />
                <div className="login-shape login-shape-2" />
                <div className="login-shape login-shape-3" />
            </div>

            <form className="login-card" onSubmit={handleLogin}>
                <div className="login-logo">
                    <div className="login-logo-icon">🎓</div>
                    <h1 className="login-title">DentLearn</h1>
                    <p className="login-subtitle">{t('adminPanel')}</p>
                </div>

                {error && (
                    <div className="login-error">
                        <span>⚠️</span> {error}
                    </div>
                )}

                <div className="login-field">
                    <label className="login-label">{t('email')}</label>
                    <div className="login-input-wrapper">
                        <span className="login-input-icon">📧</span>
                        <input
                            className="login-input"
                            type="email"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="admin@dentlearn.com"
                            dir="ltr"
                            autoFocus
                        />
                    </div>
                </div>

                <div className="login-field">
                    <label className="login-label">{t('password')}</label>
                    <div className="login-input-wrapper">
                        <span className="login-input-icon">🔒</span>
                        <input
                            className="login-input"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="••••••••"
                            dir="ltr"
                        />
                        <button
                            type="button"
                            className="login-toggle-password"
                            onClick={() => setShowPassword(!showPassword)}
                        >
                            {showPassword ? '🙈' : '👁️'}
                        </button>
                    </div>
                </div>

                <button className="login-btn" type="submit" disabled={loading || !email || !password}>
                    {loading ? (
                        <span className="login-spinner" />
                    ) : (
                        <>🔐 {t('loginButton')}</>
                    )}
                </button>
            </form>
        </div>
    );
}
