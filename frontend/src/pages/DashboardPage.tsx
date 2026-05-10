import { useEffect, useState } from 'react';
import { db } from '../services/firebaseConfig';
import { collection, onSnapshot } from 'firebase/firestore';
import { LoadingSpinner, Alert } from '../components/Common';
import { User, Video, AnalyticsData, VideoStatsResponse } from '../types';
import { Users, Video as VideoIcon, TrendingUp, Clock, Eye, CheckCircle, Award } from 'lucide-react';
import api from '../services/api';
import { formatTime } from '../utils/timeFormatter';

export function DashboardPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [videoStats, setVideoStats] = useState<VideoStatsResponse | null>(null);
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
        const [data, vStats] = await Promise.all([
          api.getAnalytics(),
          api.getVideoStats(),
        ]);
        setAnalytics(data);
        setVideoStats(vStats);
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
      value: videoStats?.totalVideos ?? videos.length,
      icon: VideoIcon,
      color: 'bg-purple-500',
    },
    {
      title: 'Avg Session Time',
      value: formatTime(analytics?.averageSessionTime || 0),
      icon: Clock,
      color: 'bg-orange-500',
    },
    {
      title: 'Total Video Views',
      value: videoStats?.totalViews ?? 0,
      icon: Eye,
      color: 'bg-indigo-500',
    },
    {
      title: 'Total Completions',
      value: videoStats?.totalCompletions ?? 0,
      icon: CheckCircle,
      color: 'bg-teal-500',
    },
    {
      title: 'Overall Completion',
      value: `${videoStats?.overallCompletionRate ?? 0}%`,
      icon: Award,
      color: 'bg-pink-500',
    },
    {
      title: 'Avg Video Watch',
      value: formatTime(analytics?.averageVideoWatchTime || 0),
      icon: Clock,
      color: 'bg-yellow-500',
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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

      {/* Top videos by views */}
      {videoStats && videoStats.videoStats.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Top Videos by Views</h2>
          <div className="space-y-3">
            {[...videoStats.videoStats]
              .sort((a, b) => b.views - a.views)
              .slice(0, 5)
              .map((v, idx) => (
                <div key={v.videoId} className="flex items-center gap-3 border-b pb-3 last:border-0 last:pb-0">
                  <span className="text-sm font-bold text-gray-400 w-5">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{v.videoTitle}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <span className="flex items-center gap-1"><Eye size={11} /> {v.views} views</span>
                      <span className="flex items-center gap-1"><CheckCircle size={11} /> {v.completions} completions</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5 mt-1.5">
                      <div
                        className="bg-purple-500 h-1.5 rounded-full"
                        style={{ width: `${Math.min(v.completionRate, 100)}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-purple-600 whitespace-nowrap">{v.completionRate}%</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
