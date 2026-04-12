import { useState, useEffect } from 'react';
import { db } from '../services/firebaseConfig';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { LoadingSpinner, Alert, EmptyState } from '../components/Common';
import { Video } from '../types';
import api from '../services/api';
import { Trash2, Edit2, Plus, Search } from 'lucide-react';
import { formatTime } from '../utils/timeFormatter';

export function VideosPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [filteredVideos, setFilteredVideos] = useState<Video[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Partial<Video>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    // Realtime listener for videos
    const q = query(collection(db, 'videos'), orderBy('sessionNumber', 'asc'));
    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const videoData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as Video[];
        setVideos(videoData);
        setFilteredVideos(videoData);
        setLoading(false);
      },
      err => {
        setError(`Error loading videos: ${err.message}`);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Filter videos based on search
  useEffect(() => {
    if (!searchQuery) {
      setFilteredVideos(videos);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredVideos(
        videos.filter(
          video =>
            video.title.toLowerCase().includes(query) ||
            video.titleSi.toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, videos]);

  const resetForm = () => {
    setFormData({});
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!formData.title || !formData.youtubeId || !formData.duration || formData.sessionNumber === undefined) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      if (editingId) {
        await api.updateVideo(editingId, formData);
        setSuccess('Video updated successfully');
      } else {
        await api.createVideo(formData as Omit<Video, 'id' | 'createdAt'>);
        setSuccess('Video created successfully');
      }
      resetForm();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (videoId: string) => {
    if (confirm('Are you sure you want to delete this video?')) {
      try {
        await api.deleteVideo(videoId);
        setSuccess('Video deleted successfully');
        setTimeout(() => setSuccess(''), 3000);
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  const handleEditClick = (video: Video) => {
    setFormData(video);
    setEditingId(video.id);
    setShowForm(true);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Videos</h1>
          <p className="text-gray-600 mt-2">Manage meditation videos</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium"
        >
          <Plus size={20} />
          Add Video
        </button>
      </div>

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}
      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-3 text-gray-400" size={20} />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search by title..."
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
        />
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              {editingId ? 'Edit Video' : 'Add New Video'}
            </h2>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Title (English) *
                  </label>
                  <input
                    type="text"
                    value={formData.title || ''}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                    placeholder="Session 1: Breathing Basics"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Title (Sinhala)
                  </label>
                  <input
                    type="text"
                    value={formData.titleSi || ''}
                    onChange={e => setFormData({ ...formData, titleSi: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                    placeholder="සැසිය 1: හbreathing"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    YouTube ID (English) *
                  </label>
                  <input
                    type="text"
                    value={formData.youtubeId || ''}
                    onChange={e => setFormData({ ...formData, youtubeId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                    placeholder="dQw4w9WgXcQ"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    YouTube ID (Sinhala)
                  </label>
                  <input
                    type="text"
                    value={formData.youtubeIdSi || ''}
                    onChange={e => setFormData({ ...formData, youtubeIdSi: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                    placeholder="dQw4w9WgXcQ"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Duration (minutes) *
                  </label>
                  <input
                    type="number"
                    value={formData.duration || ''}
                    onChange={e => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                    placeholder="10"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Session Number *
                  </label>
                  <input
                    type="number"
                    value={formData.sessionNumber || ''}
                    onChange={e => setFormData({ ...formData, sessionNumber: parseInt(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                    placeholder="1"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleSave}
                  className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium"
                >
                  {editingId ? 'Update Video' : 'Create Video'}
                </button>
                <button
                  onClick={resetForm}
                  className="flex-1 px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-900 rounded-lg font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {filteredVideos.length === 0 ? (
        <EmptyState title="No videos found" description="Create your first video to get started" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVideos.map(video => (
            <div key={video.id} className="bg-white rounded-lg shadow p-4 hover:shadow-lg transition-shadow">
              <div className="mb-4">
                <div className="aspect-video bg-gray-200 rounded-lg mb-3 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-gray-600 text-sm">YouTube ID</p>
                    <p className="text-gray-400 text-xs truncate px-2">{video.youtubeId}</p>
                  </div>
                </div>
              </div>

              <h3 className="font-bold text-gray-900 text-lg mb-2">{video.title}</h3>
              {video.titleSi && <p className="text-gray-600 text-sm mb-3">{video.titleSi}</p>}

              <div className="space-y-2 mb-4 text-sm text-gray-600">
                <p>
                  <span className="font-medium">Duration:</span> {formatTime(video.duration)}
                </p>
                <p>
                  <span className="font-medium">Session:</span> {video.sessionNumber}
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleEditClick(video)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg font-medium text-sm"
                >
                  <Edit2 size={16} />
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(video.id)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-medium text-sm"
                >
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
