import { useEffect, useState } from 'react';
import { db } from '../services/firebaseConfig';
import { collection, onSnapshot } from 'firebase/firestore';
import { LoadingSpinner, Alert } from '../components/Common';
import { User, Video, UserProgress, AnalyticsData } from '../types';
import { Users, Video as VideoIcon, TrendingUp, Clock } from 'lucide-react';
import api from '../services/api';
import { formatTime } from '../utils/timeFormatter';

export function DashboardPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);

    // Realtime listener for users
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      snapshot => {
        const userData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as User[];
        setUsers(userData);
      },
      err => {
        setError(`Error loading users: ${err.message}`);
      }
    );

    // Realtime listener for videos
    const unsubVideos = onSnapshot(
      collection(db, 'videos'),
      snapshot => {
        const videoData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as Video[];
        setVideos(videoData);
      },
      err => {
        setError(`Error loading videos: ${err.message}`);
      }
    );

    // Fetch analytics
    const fetchAnalytics = async () => {
      try {
        const data = await api.getAnalytics();
        setAnalytics(data);
        setLoading(false);
      } catch (err: any) {
        setError(`Error loading analytics: ${err.message}`);
        setLoading(false);
      }
    };

    fetchAnalytics();

    return () => {
      unsubUsers();
      unsubVideos();
    };
  }, []);

  if (loading && !analytics) return <LoadingSpinner />;

  const stats = [
    {
      title: 'Total Users',
      value: analytics?.totalUsers || 0,
      icon: Users,
      color: 'bg-blue-500',
    },
    {
      title: 'Completed Profiles',
      value: analytics?.completedProfile || 0,
      icon: TrendingUp,
      color: 'bg-green-500',
    },
    {
      title: 'Total Videos',
      value: videos.length,
      icon: VideoIcon,
      color: 'bg-purple-500',
    },
    {
      title: 'Avg Session Time',
      value: formatTime(analytics?.averageSessionTime || 0),
      icon: Clock,
      color: 'bg-orange-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Real-time analytics overview</p>
      </div>

      {error && <Alert type="error" message={error} />}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">{stat.title}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</p>
                </div>
                <div className={`${stat.color} bg-opacity-10 p-3 rounded-lg`}>
                  <Icon className={`${stat.color.replace('bg-', 'text-')}`} size={24} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Recent Sessions</h2>
          <div className="space-y-3">
            {users.slice(0, 5).map(user => (
              <div key={user.id} className="flex items-center justify-between border-b pb-3">
                <div>
                  <p className="font-medium text-gray-900">{user.fullName}</p>
                  <p className="text-sm text-gray-500">{user.email}</p>
                </div>
                <span className="text-sm font-semibold text-purple-600">
                  {formatTime(user.totalSessionTime)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Available Videos</h2>
          <div className="space-y-3">
            {videos.slice(0, 5).map(video => (
              <div key={video.id} className="flex items-center justify-between border-b pb-3">
                <div>
                  <p className="font-medium text-gray-900">{video.title}</p>
                  <p className="text-sm text-gray-500">Session {video.sessionNumber}</p>
                </div>
                <span className="text-sm font-semibold text-purple-600">{formatTime(video.duration)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
