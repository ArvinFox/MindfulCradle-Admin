import { useState, useEffect } from 'react';
import { db } from '../services/firebaseConfig';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { LoadingSpinner, Alert, EmptyState } from '../components/Common';
import { User } from '../types';
import api from '../services/api';
import { Trash2, Eye, Edit2, Search, ChevronDown, ChevronUp } from 'lucide-react';
import { ScoreCard, getDASS21Color, getMAASColor, getPWS18Color, getDASS21Classification } from '../components/ScoreCard';

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editingUser, setEditingUser] = useState<Partial<User> | null>(null);
  const [detailedProgress, setDetailedProgress] = useState<any>(null);
  const [questionnaires, setQuestionnaires] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Realtime listener for users
    const q = query(collection(db, 'users'), orderBy('email', 'asc'));
    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const userData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as User[];
        setUsers(userData);
        setFilteredUsers(userData);
        setLoading(false);
      },
      err => {
        setError(`Error loading users: ${err.message}`);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Filter users based on search
  useEffect(() => {
    if (!searchQuery) {
      setFilteredUsers(users);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredUsers(
        users.filter(
          user =>
            user.email.toLowerCase().includes(query) ||
            user.fullName.toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, users]);

  const handleDeleteUser = async (userId: string) => {
    if (confirm('Are you sure you want to delete this user? This cannot be undone.')) {
      try {
        await api.deleteUser(userId);
        setSuccess('User deleted successfully');
        setTimeout(() => setSuccess(''), 3000);
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  const handleViewUserDetails = async (user: User) => {
    setSelectedUser(user);
    setLoadingDetails(true);
    try {
      const [progress, quests] = await Promise.all([
        api.getUserDetailedProgress(user.id),
        api.getUserQuestionnaires(user.id),
      ]);
      setDetailedProgress(progress);
      setQuestionnaires(quests);
    } catch (err: any) {
      setError(`Failed to load user details: ${err.message}`);
    } finally {
      setLoadingDetails(false);
    }
  };

  const toggleSection = (section: string) => {
    const newSet = new Set(expandedSections);
    if (newSet.has(section)) {
      newSet.delete(section);
    } else {
      newSet.add(section);
    }
    setExpandedSections(newSet);
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  const handleSaveUser = async () => {
    if (!selectedUser || !editingUser) return;
    try {
      await api.updateUser(selectedUser.id, editingUser);
      setSuccess('User updated successfully');
      setEditingUser(null);
      setSelectedUser(null);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Users</h1>
          <p className="text-gray-600 mt-2">Manage application users</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-purple-600">{filteredUsers.length}</p>
          <p className="text-sm text-gray-600">Total users</p>
        </div>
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
          placeholder="Search by name or email..."
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
        />
      </div>

      {filteredUsers.length === 0 ? (
        <EmptyState title="No users found" description="Try adjusting your search criteria" />
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Name</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Email</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                    Session Time
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                    Profile Complete
                  </th>
                  <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredUsers.map(user => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{user.fullName}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{user.email}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{formatTime(user.totalSessionTime)}</td>
                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                          user.isUserRegistrationComplete
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {user.isUserRegistrationComplete ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleViewUserDetails(user)}
                          className="p-2 hover:bg-gray-100 rounded-lg text-gray-600 hover:text-blue-600"
                          title="View details"
                        >
                          <Eye size={18} />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedUser(user);
                            setEditingUser(user);
                          }}
                          className="p-2 hover:bg-gray-100 rounded-lg text-gray-600 hover:text-green-600"
                          title="Edit"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="p-2 hover:bg-gray-100 rounded-lg text-gray-600 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-4xl my-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">User Details</h2>

            {loadingDetails && <LoadingSpinner />}

            {!loadingDetails && (
              <div className="space-y-6">
                {/* Basic Info */}
                <div className="bg-gray-50 p-4 rounded-lg space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Full Name</label>
                      <input
                        type="text"
                        value={editingUser?.fullName || selectedUser.fullName}
                        onChange={e => setEditingUser({ ...editingUser, fullName: e.target.value })}
                        className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                        disabled={!editingUser}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Email</label>
                      <input
                        type="email"
                        value={editingUser?.email || selectedUser.email}
                        onChange={e => setEditingUser({ ...editingUser, email: e.target.value })}
                        className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-600"
                        disabled={!editingUser}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Total Session Time</label>
                      <p className="mt-1 px-3 py-2 bg-white rounded-lg font-semibold text-purple-600">
                        {formatTime(selectedUser.totalSessionTime)}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Video Watch Time</label>
                      <p className="mt-1 px-3 py-2 bg-white rounded-lg font-semibold text-purple-600">
                        {formatTime(selectedUser.videoWatchTime)}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Profile Complete</label>
                      <span
                        className={`mt-1 inline-block px-3 py-2 rounded-lg text-xs font-semibold ${
                          selectedUser.isUserRegistrationComplete
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {selectedUser.isUserRegistrationComplete ? 'Yes' : 'No'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Video Progress Section */}
                {detailedProgress && (
                  <div className="border rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleSection('videos')}
                      className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 font-semibold text-gray-900 border-b"
                    >
                      <span>
                        Video Progress ({detailedProgress.totalVideosCompleted}/{detailedProgress.totalVideosWatched})
                      </span>
                      {expandedSections.has('videos') ? <ChevronUp /> : <ChevronDown />}
                    </button>

                    {expandedSections.has('videos') && (
                      <div className="p-4 space-y-2 max-h-96 overflow-y-auto">
                        {detailedProgress.progress.length === 0 ? (
                          <p className="text-gray-500 text-sm">No video progress yet</p>
                        ) : (
                          detailedProgress.progress.map((video: any) => (
                            <div
                              key={video.progressId}
                              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100"
                            >
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">{video.videoTitle}</p>
                                <p className="text-sm text-gray-600">
                                  Progress: {Math.round(video.progress * 100)}% ({formatTime(video.watchedSeconds)}/{formatTime(video.duration)}) | Total Watch Time: {formatTime(video.watchedSeconds)}
                                </p>
                              </div>
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ml-4 ${
                                  video.completed
                                    ? 'bg-green-100 text-green-800'
                                    : 'bg-orange-100 text-orange-800'
                                }`}
                              >
                                {video.completed ? 'Completed' : 'In Progress'}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Questionnaires Section */}
                {questionnaires && (
                  <>
                    {/* DASS-21 */}
                    <div className="border rounded-lg overflow-hidden">
                      <button
                        onClick={() => toggleSection('dass21')}
                        className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-rose-50 to-rose-100 hover:from-rose-100 hover:to-rose-200 font-semibold text-gray-900 border-b"
                      >
                        <span>DASS-21 Assessments ({questionnaires.dass21?.length || 0})</span>
                        {expandedSections.has('dass21') ? <ChevronUp /> : <ChevronDown />}
                      </button>

                      {expandedSections.has('dass21') && (
                        <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
                          {questionnaires.dass21?.length === 0 ? (
                            <p className="text-gray-500 text-sm">No DASS-21 attempts yet</p>
                          ) : (
                            questionnaires.dass21?.map((attempt: any, idx: number) => {
                              const completedDate = attempt.completedAt?.toDate?.();
                              return (
                                <div key={idx} className="border rounded-lg p-4 bg-white">
                                  <div className="flex items-center justify-between mb-4">
                                    <p className="font-semibold text-gray-900">Attempt #{attempt.attemptNumber || idx + 1}</p>
                                    <span className="text-sm text-gray-500">
                                      {completedDate?.toLocaleDateString?.() || 'Unknown'}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 gap-3">
                                    <ScoreCard
                                      title="Depression"
                                      score={attempt.scores?.depression || 'N/A'}
                                      classification={
                                        attempt.scores?.depression
                                          ? getDASS21Classification('depression', attempt.scores.depression)
                                          : undefined
                                      }
                                      backgroundColor={
                                        attempt.scores?.depression
                                          ? getDASS21Color('depression', attempt.scores.depression)
                                          : '#B9B9B9'
                                      }
                                      isColumn
                                    />
                                    <ScoreCard
                                      title="Anxiety"
                                      score={attempt.scores?.anxiety || 'N/A'}
                                      classification={
                                        attempt.scores?.anxiety
                                          ? getDASS21Classification('anxiety', attempt.scores.anxiety)
                                          : undefined
                                      }
                                      backgroundColor={
                                        attempt.scores?.anxiety
                                          ? getDASS21Color('anxiety', attempt.scores.anxiety)
                                          : '#B9B9B9'
                                      }
                                      isColumn
                                    />
                                    <ScoreCard
                                      title="Stress"
                                      score={attempt.scores?.stress || 'N/A'}
                                      classification={
                                        attempt.scores?.stress
                                          ? getDASS21Classification('stress', attempt.scores.stress)
                                          : undefined
                                      }
                                      backgroundColor={
                                        attempt.scores?.stress
                                          ? getDASS21Color('stress', attempt.scores.stress)
                                          : '#B9B9B9'
                                      }
                                      isColumn
                                    />
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    {/* MAAS */}
                    <div className="border rounded-lg overflow-hidden">
                      <button
                        onClick={() => toggleSection('maas')}
                        className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-amber-50 to-amber-100 hover:from-amber-100 hover:to-amber-200 font-semibold text-gray-900 border-b"
                      >
                        <span>MAAS Assessments ({questionnaires.maas?.length || 0})</span>
                        {expandedSections.has('maas') ? <ChevronUp /> : <ChevronDown />}
                      </button>

                      {expandedSections.has('maas') && (
                        <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
                          {questionnaires.maas?.length === 0 ? (
                            <p className="text-gray-500 text-sm">No MAAS attempts yet</p>
                          ) : (
                            questionnaires.maas?.map((attempt: any, idx: number) => {
                              const completedDate = attempt.completedAt?.toDate?.();
                              const score = typeof attempt.maasScore === 'number' ? attempt.maasScore : null;
                              return (
                                <div key={idx} className="border rounded-lg p-4 bg-white">
                                  <div className="flex items-center justify-between mb-4">
                                    <p className="font-semibold text-gray-900">Attempt #{attempt.attemptNumber || idx + 1}</p>
                                    <span className="text-sm text-gray-500">
                                      {completedDate?.toLocaleDateString?.() || 'Unknown'}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-4">
                                    <ScoreCard
                                      title="Mindfulness Score"
                                      score={score?.toFixed(2) || 'N/A'}
                                      classification={attempt.classification || undefined}
                                      backgroundColor={score ? getMAASColor(score) : '#B9B9B9'}
                                      isColumn
                                    />
                                    <div className="flex items-center justify-center p-4 bg-gray-50 rounded-lg">
                                      <div className="text-center">
                                        <p className="text-sm text-gray-600 mb-2">Scale: 1-6</p>
                                        <p className="text-xs text-gray-500">
                                          {score && score >= 4 ? 'High Level' : score ? 'Low Level' : 'N/A'}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    {/* PWS-18 */}
                    <div className="border rounded-lg overflow-hidden">
                      <button
                        onClick={() => toggleSection('pws18')}
                        className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-green-50 to-green-100 hover:from-green-100 hover:to-green-200 font-semibold text-gray-900 border-b"
                      >
                        <span>PWS-18 Assessments ({questionnaires.pws18?.length || 0})</span>
                        {expandedSections.has('pws18') ? <ChevronUp /> : <ChevronDown />}
                      </button>

                      {expandedSections.has('pws18') && (
                        <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
                          {questionnaires.pws18?.length === 0 ? (
                            <p className="text-gray-500 text-sm">No PWS-18 attempts yet</p>
                          ) : (
                            questionnaires.pws18?.map((attempt: any, idx: number) => {
                              const completedDate = attempt.completedAt?.toDate?.();
                              return (
                                <div key={idx} className="border rounded-lg p-4 bg-white">
                                  <div className="flex items-center justify-between mb-4">
                                    <p className="font-semibold text-gray-900">Attempt #{attempt.attemptNumber || idx + 1}</p>
                                    <span className="text-sm text-gray-500">
                                      {completedDate?.toLocaleDateString?.() || 'Unknown'}
                                    </span>
                                  </div>
                                  {attempt.subscaleScores && typeof attempt.subscaleScores === 'object' ? (
                                    <div className="grid grid-cols-2 gap-3">
                                      {Object.entries(attempt.subscaleScores).map(([key, value]: [string, any]) => {
                                        const numValue = typeof value === 'number' ? value : 0;
                                        return (
                                          <ScoreCard
                                            key={key}
                                            title={key}
                                            score={typeof value === 'number' ? value.toFixed(2) : 'N/A'}
                                            backgroundColor={numValue ? getPWS18Color(numValue) : '#B9B9B9'}
                                            isColumn
                                          />
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-gray-600">No scores available</p>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3">
                  {editingUser ? (
                    <>
                      <button
                        onClick={handleSaveUser}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium"
                      >
                        Save Changes
                      </button>
                      <button
                        onClick={() => setEditingUser(null)}
                        className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-900 rounded-lg font-medium"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setEditingUser(selectedUser)}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium"
                    >
                      Edit User
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setSelectedUser(null);
                      setEditingUser(null);
                      setDetailedProgress(null);
                      setQuestionnaires(null);
                    }}
                    className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-900 rounded-lg font-medium ml-auto"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
