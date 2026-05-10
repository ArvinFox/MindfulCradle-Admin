import { useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { UsersPage } from './pages/UsersPage';
import { VideosPage } from './pages/VideosPage';
import { VideoAnalyticsPage } from './pages/VideoAnalyticsPage';
import { QuestionnaireSettingsPage } from './pages/QuestionnaireSettingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { Sidebar } from './components/Sidebar';
import { LoadingSpinner } from './components/Common';

function App() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState<'dashboard' | 'users' | 'videos' | 'video-analytics' | 'questionnaire-settings' | 'notifications'>('dashboard');

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar activePage={activePage} onPageChange={setActivePage} />

      <main className="flex-1 overflow-auto">
        <div className="p-8">
          {activePage === 'dashboard' && <DashboardPage />}
          {activePage === 'users' && <UsersPage />}
          {activePage === 'videos' && <VideosPage />}
          {activePage === 'video-analytics' && <VideoAnalyticsPage />}
          {activePage === 'questionnaire-settings' && <QuestionnaireSettingsPage />}
          {activePage === 'notifications' && <NotificationsPage />}
        </div>
      </main>
    </div>
  );
}

export default App;
