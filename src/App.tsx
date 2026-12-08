import { useEffect, useState } from 'react';
import { ToastProvider } from './components/ToastContext';
import { Layout } from './components/Layout';
import { useDatabase } from './db/useDatabase';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PostJobPage } from './pages/PostJobPage';
import { FreelancersPage } from './pages/FreelancersPage';
import { FreelancerPublicPage } from './pages/FreelancerPublicPage';
import { OrdersPage } from './pages/OrdersPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { FreelancerProfilePage } from './pages/FreelancerProfilePage';
import { WalletPage } from './pages/WalletPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { UserRole } from './types';

function parseHashRoute(): { pathname: string; params: URLSearchParams; raw: string } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathname, query] = raw.split('?');
  return {
    pathname: pathname || '/',
    params: new URLSearchParams(query || ''),
    raw,
  };
}

function AppRouter() {
  const db = useDatabase();
  const [route, setRoute] = useState(parseHashRoute);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gigkampus_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('gigkampus_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    window.location.hash = `#${normalized}`;
    setRoute(parseHashRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentUser = db.currentUserId
    ? db.users.find((u) => u.id === db.currentUserId) || null
    : null;

  const toggleDarkMode = () => setDarkMode((prev) => !prev);

  // Auth Gate: saat belum masuk, wajib melewati halaman Login/Daftar tersendiri sebelum masuk Beranda
  if (!currentUser) {
    const roleParam = route.params.get('role') as UserRole | null;
    const explicitNext = route.params.get('next');
    const intendedNext =
      explicitNext || (route.pathname !== '/login' && route.pathname !== '/' ? route.raw : '/');

    return (
      <LoginPage
        db={db}
        navigate={navigate}
        defaultRole={roleParam || 'klien'}
        nextPath={intendedNext}
        darkMode={darkMode}
        toggleDarkMode={toggleDarkMode}
      />
    );
  }

  const renderPage = () => {
    const { pathname, params } = route;

    if (pathname === '/' || pathname === '' || pathname === '/login') {
      return <HomePage db={db} navigate={navigate} />;
    }

    if (pathname === '/post-job') {
      const jobIdParam = params.get('jobId') || undefined;
      return <PostJobPage db={db} navigate={navigate} initialJobId={jobIdParam} />;
    }

    if (pathname === '/freelancers') {
      return <FreelancersPage db={db} navigate={navigate} />;
    }

    if (pathname.startsWith('/freelancer/')) {
      const userId = pathname.replace('/freelancer/', '');
      return <FreelancerPublicPage db={db} userId={userId} navigate={navigate} />;
    }

    if (pathname === '/orders') {
      return <OrdersPage db={db} navigate={navigate} />;
    }

    if (pathname.startsWith('/job/')) {
      const jobId = pathname.replace('/job/', '');
      return <JobDetailPage db={db} jobId={jobId} navigate={navigate} />;
    }

    if (pathname === '/freelancer-profile') {
      return <FreelancerProfilePage db={db} navigate={navigate} />;
    }

    if (pathname === '/wallet') {
      return <WalletPage db={db} navigate={navigate} />;
    }

    if (pathname === '/payments') {
      return <PaymentsPage db={db} navigate={navigate} />;
    }

    if (pathname === '/admin') {
      return <AdminDashboardPage db={db} navigate={navigate} />;
    }

    return <HomePage db={db} navigate={navigate} />;
  };

  return (
    <Layout
      db={db}
      currentPath={route.pathname === '/login' ? '/' : route.pathname}
      navigate={navigate}
      darkMode={darkMode}
      toggleDarkMode={toggleDarkMode}
    >
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppRouter />
    </ToastProvider>
  );
}
