import { useAuth } from '../contexts/AuthContext';
import { BarChart3, Users, Video, LogOut, TrendingUp, Settings, Bell } from 'lucide-react';

interface SidebarProps {
  activePage: 'dashboard' | 'users' | 'videos' | 'video-analytics' | 'questionnaire-settings' | 'notifications';
  onPageChange: (page: 'dashboard' | 'users' | 'videos' | 'video-analytics' | 'questionnaire-settings' | 'notifications') => void;
}

export function Sidebar({ activePage, onPageChange }: SidebarProps) {
  const { user, logout } = useAuth();

  const menuItems = [
    { id: 'dashboard', label: 'Analytics', icon: BarChart3 },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'video-analytics', label: 'Video Analytics', icon: TrendingUp },
    { id: 'questionnaire-settings', label: 'Questionnaire Settings', icon: Settings },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="w-64 bg-gray-900 text-white flex flex-col h-screen">
      <div className="p-6 border-b border-gray-700">
        <h1 className="text-2xl font-bold">MindfulCradle</h1>
        <p className="text-gray-400 text-sm mt-2">Admin Panel</p>
      </div>

      <nav className="flex-1 p-6">
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onPageChange(item.id as any)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg margin-b-2 transition-colors ${
                isActive
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-6 border-t border-gray-700">
        <div className="mb-4">
          <p className="text-gray-400 text-xs">Logged in as</p>
          <p className="text-white font-semibold truncate">{user?.email}</p>
        </div>
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}
