import { useState, useEffect } from 'react';
import { LoadingSpinner, Alert, EmptyState } from '../components/Common';
import { User, Video, VideoStats } from '../types';
import api from '../services/api';
import { BarChart3, X, Eye, CheckCircle, Clock } from 'lucide-react';
import { db } from '../services/firebaseConfig';
import { collection, onSnapshot } from 'firebase/firestore';
import { formatTime } from '../utils/timeFormatter';

interface VideoWithStats extends Video {
  stats?: VideoStats;
  watchedBy?: Array<{
    userId: string;
    userName: string;
    watchTime: number;
    completed: boolean;
  }>;
}

export function VideoAnalyticsPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [videoStats, setVideoStats] = useState<VideoStats[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedVideo, setSelectedVideo] = useState<VideoWithStats | null>(null);

  useEffect(() => {
    setLoading(true);

    // Fetch videos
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

    // Fetch users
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

    // Fetch analytics
    const fetchAnalytics = async () => {
      try {
        const stats = await api.getVideoStats();
        setVideoStats(stats.videoStats || []);
        setLoading(false);
      } catch (err: any) {
        setError(`Error loading analytics: ${err.message}`);
        setLoading(false);
      }
    };

    fetchAnalytics();

    return () => {
      unsubVideos();
      unsubUsers();
    };
  }, []);

  const handleVideoClick = async (video: Video) => {
    try {
      const stat = videoStats.find(s => s.videoId === video.id);
      const videoWithStats: VideoWithStats = {
        ...video,
        stats: stat,
        watchedBy: [],
      };

      // Get users who watched this video
      for (const user of users) {
        const progress = await api.getUserDetailedProgress(user.id);
        const videoProgress = progress.progress?.find(
          (p: any) => p.videoId === video.id
        );
        if (videoProgress) {
          videoWithStats.watchedBy?.push({
            userId: user.id,
            userName: user.fullName,
            watchTime: videoProgress.watchTime || 0,
            completed: videoProgress.completed || false,
          });
        }
      }

      // Sort by watch time descending
      videoWithStats.watchedBy?.sort((a, b) => b.watchTime - a.watchTime);

      setSelectedVideo(videoWithStats);
    } catch (err: any) {
      setError(`Failed to load video details: ${err.message}`);
    }
  };

  if (loading) return <LoadingSpinner />;

  const videosWithStats = videos.map(video => {
    const stats = videoStats.find(s => s.videoId === video.id);
    return { ...video, stats };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Video Analytics</h1>
        <p className="text-gray-600 mt-2">View video performance and user engagement</p>
      </div>

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}

      {videosWithStats.length === 0 ? (
        <EmptyState title="No videos available" description="Videos will appear here once they are added" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {videosWithStats.map(video => (
            <button
              key={video.id}
              onClick={() => handleVideoClick(video)}
              className="bg-white rounded-lg shadow p-6 text-left hover:shadow-lg transition-shadow cursor-pointer"
            >
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900 flex-1 pr-2">{video.title}</h3>
                <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2 py-1 rounded whitespace-nowrap">
                  Session {video.sessionNumber}
                </span>
              </div>

              <p className="text-sm text-gray-600 mb-4 line-clamp-2">{video.titleSi}</p>

              {video.stats ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg">
                    <Eye className="text-blue-600" size={18} />
                    <div>
                      <p className="text-xs text-gray-600">Views</p>
                      <p className="text-lg font-bold text-blue-600">{video.stats.views}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                    <CheckCircle className="text-green-600" size={18} />
                    <div>
                      <p className="text-xs text-gray-600">Completions</p>
                      <p className="text-lg font-bold text-green-600">{video.stats.completions}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-3 bg-purple-50 rounded-lg">
                    <BarChart3 className="text-purple-600" size={18} />
                    <div>
                      <p className="text-xs text-gray-600">Completion Rate</p>
                      <p className="text-lg font-bold text-purple-600">{video.stats.completionRate}%</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500">No statistics available</p>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Video Details Modal */}
      {selectedVideo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl p-4 md:p-6 w-full max-w-full sm:max-w-md md:max-w-2xl mx-auto my-4 md:my-8 max-h-screen md:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{selectedVideo.title}</h2>
                <p className="text-gray-600 mt-1">Session {selectedVideo.sessionNumber}</p>
              </div>
              <button
                onClick={() => setSelectedVideo(null)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X size={24} />
              </button>
            </div>

            {/* Stats Summary */}
            {selectedVideo.stats && (
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-blue-50 p-4 rounded-lg text-center">
                  <p className="text-sm text-gray-600">Views</p>
                  <p className="text-3xl font-bold text-blue-600">{selectedVideo.stats.views}</p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <p className="text-sm text-gray-600">Completions</p>
                  <p className="text-3xl font-bold text-green-600">{selectedVideo.stats.completions}</p>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg text-center">
                  <p className="text-sm text-gray-600">Completion Rate</p>
                  <p className="text-3xl font-bold text-purple-600">{selectedVideo.stats.completionRate}%</p>
                </div>
              </div>
            )}

            {/* Users who watched */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">
                Watched by {selectedVideo.watchedBy?.length || 0} user{selectedVideo.watchedBy?.length !== 1 ? 's' : ''}
              </h3>

              {selectedVideo.watchedBy && selectedVideo.watchedBy.length > 0 ? (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {selectedVideo.watchedBy.map(watcher => (
                    <div
                      key={watcher.userId}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{watcher.userName}</p>
                        <div className="flex gap-4 mt-1 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <Clock size={14} />
                            {formatTime(watcher.watchTime)}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                          watcher.completed
                            ? 'bg-green-100 text-green-800'
                            : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {watcher.completed ? 'Completed' : 'In Progress'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">No users have watched this video yet</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
