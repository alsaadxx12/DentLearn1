import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import { auth } from './firebase';
import { subscribeCategories, syncAuthUserToFirestore } from './firestore';
import { useI18n } from './I18nContext';
import Ads from './pages/Ads';
import Categories from './pages/Categories';
import Courses from './pages/Courses';
import Dashboard from './pages/Dashboard';
import LoginPage from './pages/LoginPage';
import Support from './pages/Support';
import Users from './pages/Users';
import Wallet from './pages/Wallet';
import type { Category } from './types';

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activePage, setActivePage] = useState('dashboard');
  const [categories, setCategories] = useState<Category[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { dir } = useI18n();

  // Listen for auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthLoading(false);
      if (user) {
        syncAuthUserToFirestore(user);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authUser) return;
    const unsub = subscribeCategories((data) => setCategories(data));
    return () => unsub();
  }, [authUser]);

  const handleLogout = async () => {
    await signOut(auth);
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-spinner" />
      </div>
    );
  }

  // Not authenticated — show login
  if (!authUser) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard': return <Dashboard onNavigate={setActivePage} />;
      case 'courses': return <Courses categories={categories} />;
      case 'categories': return <Categories categories={categories} />;
      case 'ads': return <Ads />;
      case 'users': return <Users />;
      case 'wallet': return <Wallet />;
      case 'support': return <Support />;
      default: return <Dashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`} dir={dir}>
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        onLogout={handleLogout}
      />
      <main className="main-content">
        {renderPage()}
      </main>
    </div>
  );
}
