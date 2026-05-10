import { useState, useEffect, useCallback } from 'react';
import { LoadingSpinner, Alert, EmptyState } from '../components/Common';
import { VideoStats, VideoDetailedStats, VideoTrends } from '../types';
import api from '../services/api';
import { BarChart3, X, Eye, CheckCircle, Clock, TrendingUp, Users, Award } from 'lucide-react';
import { formatTime } from '../utils/timeFormatter';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';

type SortKey = 'sessionNumber' | 'views' | 'completions' | 'completionRate';
type TrendRange = 7 | 14 | 30;

export function VideoAnalyticsPage() {
  const [statsResponse, setStatsResponse] = useState<{
    totalVideos: number;
    totalViews: number;
    totalCompletions: number;
    overallCompletionRate: number;
    videoStats: VideoStats[];
  } | null>(null);
  const [trends, setTrends] = useState<VideoTrends | null>(null);
  const [trendRange, setTrendRange] = useState<TrendRange>(30);
  const [loading, setLoading] = useState(true);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [error, setError] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('sessionNumber');
  const [sortDesc, setSortDesc] = useState(false);
  const [selectedStats, setSelectedStats] = useState<VideoDetailedStats | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [stats, trendData] = await Promise.all([
          api.getVideoStats(),
          api.getVideoTrends(30),
        ]);
        setStatsResponse(stats);
        setTrends(trendData);
      } catch (err: any) {
        setError(`Error loading analytics: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const loadTrends = useCallback(async (days: TrendRange) => {
    setTrendsLoading(true);
    try {
      const trendData = await api.getVideoTrends(days);
      setTrends(trendData);
      setTrendRange(days);
    } catch (err: any) {
      setError(`Error loading trends: ${err.message}`);
    } finally {
      setTrendsLoading(false);
    }
  }, []);

  const handleVideoClick = async (videoId: string) => {
    setDetailLoading(true);
    setSelectedStats(null);
    try {
      const detail = await api.getVideoDetailedStats(videoId);
      setSelectedStats(detail);
    } catch (err: any) {
      setError(`Failed to load video details: ${err.message}`);
    } finally {
      setDetailLoading(false);
    }
  };

  const sortedStats = statsResponse
    ? [...statsResponse.videoStats].sort((a, b) => {
        const mul = sortDesc ? -1 : 1;
        if (sortKey === 'sessionNumber') return mul * (a.sessionNumber - b.sessionNumber);
        if (sortKey === 'views') return mul * (a.views - b.views);
        if (sortKey === 'completions') return mul * (a.completions - b.completions);
        if (sortKey === 'completionRate') return mul * (a.completionRate - b.completionRate);
        return 0;
      })
    : [];

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc(d => !d);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const SortButton = ({ label, field }: { label: string; field: SortKey }) => (
    <button
      onClick={() => toggleSort(field)}
      className={`px-3 py-1 text-xs rounded-full border transition-colors ${
        sortKey === field
          ? 'bg-purple-600 text-white border-purple-600'
          : 'bg-white text-gray-600 border-gray-300 hover:border-purple-400'
      }`}
    >
      {label} {sortKey === field ? (sortDesc ? 'desc' : 'asc') : ''}
    </button>
  );

  if (loading) return <LoadingSpinner />;

  const barData = sortedStats.map(v => ({
    name: `S${v.sessionNumber}`,
    fullName: v.videoTitle,
    Views: v.views,
    Completions: v.completions,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Video Analytics</h1>
        <p className="text-gray-600 mt-2">Track video performance and user engagement</p>
      </div>

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}

      {statsResponse && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg shadow p-5 flex items-center gap-4">
            <div className="bg-blue-100 p-3 rounded-lg">
              <BarChart3 className="text-blue-600" size={22} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Videos</p>
              <p className="text-2xl font-bold text-gray-900">{statsResponse.totalVideos}</p>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-5 flex items-center gap-4">
            <div className="bg-indigo-100 p-3 rounded-lg">
              <Eye className="text-indigo-600" size={22} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Views</p>
              <p className="text-2xl font-bold text-gray-900">{statsResponse.totalViews}</p>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-5 flex items-center gap-4">
            <div className="bg-green-100 p-3 rounded-lg">
              <CheckCircle className="text-green-600" size={22} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Total Completions</p>
              <p className="text-2xl font-bold text-gray-900">{statsResponse.totalCompletions}</p>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-5 flex items-center gap-4">
            <div className="bg-purple-100 p-3 rounded-lg">
              <Award className="text-purple-600" size={22} />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-medium">Overall Completion</p>
              <p className="text-2xl font-bold text-gray-900">{statsResponse.overallCompletionRate}%</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <TrendingUp size={20} className="text-purple-600" /> Activity Trend
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">Daily views and completions</p>
          </div>
          <div className="flex gap-2">
            {([7, 14, 30] as TrendRange[]).map(d => (
              <button
                key={d}
                onClick={() => loadTrends(d)}
                disabled={trendsLoading}
                className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                  trendRange === d
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-purple-400'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
        {trendsLoading ? (
          <div className="h-48 flex items-center justify-center text-gray-400">Loading...</div>
        ) : trends && trends.trends.some(t => t.views > 0 || t.completions > 0) ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trends.trends} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                formatter={(value, name) => [value, name]}
                labelFormatter={(l) => `Date: ${l}`}
              />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="views" stroke="#6366f1" strokeWidth={2} dot={false} name="Views" />
              <Line type="monotone" dataKey="completions" stroke="#22c55e" strokeWidth={2} dot={false} name="Completions" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
            No activity recorded in this period
          </div>
        )}
      </div>

      {sortedStats.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Views vs Completions per Video</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={barData} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                content={({ label, payload }) => {
                  const entry = (payload as any)?.[0]?.payload;
                  const title = entry ? entry.fullName : label;
                  const views = (payload as any)?.[0]?.value ?? 0;
                  const completions = (payload as any)?.[1]?.value ?? 0;
                  return (
                    <div className="bg-white border border-gray-200 rounded shadow p-2 text-xs">
                      <p className="font-semibold text-gray-800 mb-1">{title}</p>
                      <p className="text-indigo-600">Views: {views}</p>
                      <p className="text-green-600">Completions: {completions}</p>
                    </div>
                  );
                }}
              />
              <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Views" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Completions" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Per-Video Breakdown</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500">Sort:</span>
            <SortButton label="Session" field="sessionNumber" />
            <SortButton label="Views" field="views" />
            <SortButton label="Completions" field="completions" />
            <SortButton label="Rate" field="completionRate" />
          </div>
        </div>

        {sortedStats.length === 0 ? (
          <EmptyState title="No video data available" description="Video stats will appear once users start watching" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedStats.map(video => (
              <button
                key={video.videoId}
                onClick={() => handleVideoClick(video.videoId)}
                className="bg-white rounded-lg shadow p-5 text-left hover:shadow-lg transition-shadow cursor-pointer border border-transparent hover:border-purple-200"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-base font-bold text-gray-900 flex-1 pr-2 leading-snug">
                    {video.videoTitle}
                  </h3>
                  <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2 py-1 rounded whitespace-nowrap">
                    S{video.sessionNumber}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="bg-indigo-50 rounded-lg p-2.5">
                    <p className="text-xs text-gray-500">Views</p>
                    <p className="text-xl font-bold text-indigo-600">{video.views}</p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-2.5">
                    <p className="text-xs text-gray-500">Completions</p>
                    <p className="text-xl font-bold text-green-600">{video.completions}</p>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-500">Completion rate</span>
                    <span className="font-semibold text-purple-700">{video.completionRate}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="bg-purple-500 h-2 rounded-full transition-all"
                      style={{ width: `${Math.min(video.completionRate, 100)}%` }}
                    />
                  </div>
                </div>

                {video.avgWatchedSeconds > 0 && (
                  <div className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                    <Clock size={12} />
                    Avg watch time: {formatTime(video.avgWatchedSeconds)}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {(detailLoading || selectedStats) && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={e => { if (e.target === e.currentTarget) setSelectedStats(null); }}
        >
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            {detailLoading ? (
              <div className="p-12 flex items-center justify-center">
                <LoadingSpinner />
              </div>
            ) : selectedStats && (
              <>
                <div className="flex items-start justify-between p-6 border-b">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">{selectedStats.video.title}</h2>
                    <p className="text-sm text-gray-500 mt-0.5">Session {selectedStats.video.sessionNumber}</p>
                  </div>
                  <button
                    onClick={() => setSelectedStats(null)}
                    className="p-2 hover:bg-gray-100 rounded-lg"
                  >
                    <X size={22} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-3 p-6 border-b">
                  <div className="bg-indigo-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-gray-500 mb-1">Views</p>
                    <p className="text-2xl font-bold text-indigo-600">{selectedStats.views}</p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-gray-500 mb-1">Completions</p>
                    <p className="text-2xl font-bold text-green-600">{selectedStats.completions}</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-gray-500 mb-1">Rate</p>
                    <p className="text-2xl font-bold text-purple-600">{selectedStats.completionRate}%</p>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-3 text-center">
                    <p className="text-xs text-gray-500 mb-1">Avg Watch</p>
                    <p className="text-lg font-bold text-orange-600">{formatTime(selectedStats.avgWatchedSeconds)}</p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1">
                    <Users size={14} />
                    {selectedStats.views} user{selectedStats.views !== 1 ? 's' : ''} watched this video
                  </h3>

                  {selectedStats.watchers.length === 0 ? (
                    <p className="text-sm text-gray-500">No users have watched this video yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedStats.watchers.map(w => (
                        <div
                          key={w.userId}
                          className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-900 truncate">{w.userName}</p>
                            <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
                              <Clock size={11} />
                              {formatTime(w.watchedSeconds)}
                              {selectedStats.video.duration > 0 && (
                                <span className="text-gray-400">
                                  {' '}/ {formatTime(selectedStats.video.duration)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="ml-3 flex flex-col items-end gap-1">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                w.completed
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-orange-100 text-orange-800'
                              }`}
                            >
                              {w.completed ? 'Completed' : 'In Progress'}
                            </span>
                            {selectedStats.video.duration > 0 && (
                              <div className="w-24 bg-gray-200 rounded-full h-1.5">
                                <div
                                  className={`h-1.5 rounded-full ${w.completed ? 'bg-green-500' : 'bg-orange-400'}`}
                                  style={{
                                    width: `${Math.min(
                                      (w.watchedSeconds / selectedStats.video.duration) * 100,
                                      100
                                    )}%`,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
