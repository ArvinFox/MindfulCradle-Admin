import * as admin from 'firebase-admin';

export class FirebaseService {
  private db: FirebaseFirestore.Firestore;

  constructor() {
    this.db = admin.firestore();
  }

  private parseDateInput(value: unknown): Date | null {
    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      return isNaN(value.getTime()) ? null : value;
    }

    if (value instanceof admin.firestore.Timestamp) {
      return value.toDate();
    }

    if (typeof value === 'string' || typeof value === 'number') {
      const parsed = new Date(value);
      return isNaN(parsed.getTime()) ? null : parsed;
    }

    if (typeof value === 'object') {
      const timestampLike = value as {
        seconds?: number;
        _seconds?: number;
        nanoseconds?: number;
        _nanoseconds?: number;
      };

      const seconds = timestampLike.seconds ?? timestampLike._seconds;
      const nanoseconds = timestampLike.nanoseconds ?? timestampLike._nanoseconds ?? 0;

      if (typeof seconds === 'number' && typeof nanoseconds === 'number') {
        const millis = seconds * 1000 + Math.floor(nanoseconds / 1000000);
        const parsed = new Date(millis);
        return isNaN(parsed.getTime()) ? null : parsed;
      }
    }

    return null;
  }

  // ============= USER OPERATIONS =============
  async getUsers(limit: number = 20, startAfter?: string) {
    try {
      let query = this.db.collection('users').limit(limit + 1);

      if (startAfter) {
        const doc = await this.db.collection('users').doc(startAfter).get();
        query = query.startAfter(doc);
      }

      const snapshot = await query.get();
      const users = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      return {
        users: users.slice(0, limit),
        hasMore: users.length > limit,
        nextCursor: users.length > limit ? users[limit - 1].id : null,
      };
    } catch (error) {
      throw new Error(`Failed to fetch users: ${error}`);
    }
  }

  async getUserById(userId: string) {
    try {
      const doc = await this.db.collection('users').doc(userId).get();
      if (!doc.exists) {
        throw new Error('User not found');
      }
      return { id: doc.id, ...doc.data() };
    } catch (error) {
      throw new Error(`Failed to fetch user: ${error}`);
    }
  }

  async updateUser(userId: string, data: Record<string, any>) {
    try {
      await this.db.collection('users').doc(userId).update(data);
      return { id: userId, ...data };
    } catch (error) {
      throw new Error(`Failed to update user: ${error}`);
    }
  }

  async deleteUser(userId: string) {
    try {
      await this.db.collection('users').doc(userId).delete();
      // Also delete user's progress data
      const progressDocs = await this.db
        .collection('userProgress')
        .where('userId', '==', userId)
        .get();

      const batch = this.db.batch();
      progressDocs.docs.forEach(doc => batch.delete(doc.ref));
      await batch.commit();

      return { success: true };
    } catch (error) {
      throw new Error(`Failed to delete user: ${error}`);
    }
  }

  // ============= VIDEO OPERATIONS =============
  async getVideos(limit: number = 50) {
    try {
      const snapshot = await this.db
        .collection('videos')
        .orderBy('sessionNumber', 'asc')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(`Failed to fetch videos: ${error}`);
    }
  }

  async getVideoById(videoId: string) {
    try {
      const doc = await this.db.collection('videos').doc(videoId).get();
      if (!doc.exists) {
        throw new Error('Video not found');
      }
      return { id: doc.id, ...doc.data() };
    } catch (error) {
      throw new Error(`Failed to fetch video: ${error}`);
    }
  }

  async createVideo(data: Record<string, any>) {
    try {
      const docRef = await this.db.collection('videos').add(data);
      return { id: docRef.id, ...data };
    } catch (error) {
      throw new Error(`Failed to create video: ${error}`);
    }
  }

  async updateVideo(videoId: string, data: Record<string, any>) {
    try {
      await this.db.collection('videos').doc(videoId).update(data);
      return { id: videoId, ...data };
    } catch (error) {
      throw new Error(`Failed to update video: ${error}`);
    }
  }

  async deleteVideo(videoId: string) {
    try {
      await this.db.collection('videos').doc(videoId).delete();
      return { success: true };
    } catch (error) {
      throw new Error(`Failed to delete video: ${error}`);
    }
  }

  // ============= ANALYTICS OPERATIONS =============
  async getUserAnalytics() {
    try {
      const usersSnapshot = await this.db.collection('users').get();
      const totalUsers = usersSnapshot.size;

      let completedProfile = 0;
      let totalSessionTime = 0;

      usersSnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.isUserRegistrationComplete) {
          completedProfile++;
        }
        totalSessionTime += data.totalSessionTime || 0;
      });

      // Compute total video watch time from subcollections (users/{id}/videoProgress/{videoId})
      let totalVideoWatchTime = 0;
      await Promise.all(
        usersSnapshot.docs.map(async userDoc => {
          const progressSnapshot = await this.db
            .collection('users')
            .doc(userDoc.id)
            .collection('videoProgress')
            .get();
          progressSnapshot.docs.forEach(progDoc => {
            totalVideoWatchTime += progDoc.data().watchedSeconds ?? 0;
          });
        })
      );

      // Get video completion stats
      const progressSnapshot = await this.db.collection('userProgress').get();
      let completedVideos = 0;
      const videoStats: Record<string, number> = {};

      progressSnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.completed) {
          completedVideos++;
        }
        const videoId = data.videoId;
        videoStats[videoId] = (videoStats[videoId] || 0) + 1;
      });

      return {
        totalUsers,
        completedProfile,
        averageSessionTime: totalUsers > 0 ? Math.round(totalSessionTime / totalUsers) : 0,
        averageVideoWatchTime: totalUsers > 0 ? Math.round(totalVideoWatchTime / totalUsers) : 0,
        totalProgressRecords: progressSnapshot.size,
        completedVideos,
        mostWatchedVideo: Object.entries(videoStats).sort(([, a], [, b]) => b - a)[0]?.[0] || 'N/A',
      };
    } catch (error) {
      throw new Error(`Failed to fetch analytics: ${error}`);
    }
  }

  async getVideoStats() {
    try {
      const videosSnapshot = await this.db.collection('videos').get();
      const videos = videosSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];

      // Progress is stored in users/{userId}/videoProgress/{videoId} subcollections
      const usersSnapshot = await this.db.collection('users').get();
      const progressByVideo: Record<string, { total: number; completed: number; totalWatchedSeconds: number }> = {};

      await Promise.all(
        usersSnapshot.docs.map(async userDoc => {
          const progressSnapshot = await this.db
            .collection('users')
            .doc(userDoc.id)
            .collection('videoProgress')
            .get();

          progressSnapshot.docs.forEach(doc => {
            const data = doc.data();
            const videoId = doc.id;
            const duration = videos.find((v: any) => v.id === videoId)?.duration ?? 0;
            const watchedSeconds = data.watchedSeconds ?? 0;
            const completed = duration > 0 && watchedSeconds >= duration;

            if (!progressByVideo[videoId]) {
              progressByVideo[videoId] = { total: 0, completed: 0, totalWatchedSeconds: 0 };
            }
            progressByVideo[videoId].total++;
            progressByVideo[videoId].totalWatchedSeconds += watchedSeconds;
            if (completed) {
              progressByVideo[videoId].completed++;
            }
          });
        })
      );

      const videoStats = videos.map(video => {
        const stats = progressByVideo[video.id] ?? { total: 0, completed: 0, totalWatchedSeconds: 0 };
        return {
          videoId: video.id,
          videoTitle: video.title ?? 'Unknown',
          sessionNumber: video.sessionNumber ?? 0,
          duration: video.duration ?? 0,
          views: stats.total,
          completions: stats.completed,
          completionRate: stats.total > 0 ? parseFloat(((stats.completed / stats.total) * 100).toFixed(1)) : 0,
          avgWatchedSeconds: stats.total > 0 ? Math.round(stats.totalWatchedSeconds / stats.total) : 0,
        };
      });

      // Sort by sessionNumber for consistent ordering
      videoStats.sort((a, b) => a.sessionNumber - b.sessionNumber);

      return {
        totalVideos: videos.length,
        totalViews: videoStats.reduce((sum, v) => sum + v.views, 0),
        totalCompletions: videoStats.reduce((sum, v) => sum + v.completions, 0),
        overallCompletionRate: (() => {
          const total = videoStats.reduce((sum, v) => sum + v.views, 0);
          const completed = videoStats.reduce((sum, v) => sum + v.completions, 0);
          return total > 0 ? parseFloat(((completed / total) * 100).toFixed(1)) : 0;
        })(),
        videoStats,
      };
    } catch (error) {
      throw new Error(`Failed to fetch video stats: ${error}`);
    }
  }

  async getVideoDetailedStats(videoId: string) {
    try {
      const videoDoc = await this.db.collection('videos').doc(videoId).get();
      if (!videoDoc.exists) throw new Error('Video not found');
      const video = { id: videoDoc.id, ...videoDoc.data() } as any;

      const usersSnapshot = await this.db.collection('users').get();
      const watchers: Array<{
        userId: string;
        userName: string;
        watchedSeconds: number;
        completed: boolean;
        updatedAt: Date | null;
      }> = [];

      await Promise.all(
        usersSnapshot.docs.map(async userDoc => {
          const userData = userDoc.data();
          const progDoc = await this.db
            .collection('users')
            .doc(userDoc.id)
            .collection('videoProgress')
            .doc(videoId)
            .get();

          if (progDoc.exists) {
            const data = progDoc.data()!;
            const watchedSeconds = data.watchedSeconds ?? 0;
            const duration = video.duration ?? 0;
            const completed = duration > 0 && watchedSeconds >= duration;
            watchers.push({
              userId: userDoc.id,
              userName: userData.fullName ?? userData.email ?? 'Unknown',
              watchedSeconds,
              completed,
              updatedAt: this.parseDateInput(data.updatedAt),
            });
          }
        })
      );

      watchers.sort((a, b) => b.watchedSeconds - a.watchedSeconds);

      const totalWatched = watchers.reduce((sum, w) => sum + w.watchedSeconds, 0);
      return {
        video,
        views: watchers.length,
        completions: watchers.filter(w => w.completed).length,
        completionRate: watchers.length > 0
          ? parseFloat(((watchers.filter(w => w.completed).length / watchers.length) * 100).toFixed(1))
          : 0,
        avgWatchedSeconds: watchers.length > 0 ? Math.round(totalWatched / watchers.length) : 0,
        watchers,
      };
    } catch (error) {
      throw new Error(`Failed to fetch video detailed stats: ${error}`);
    }
  }

  async getVideoTrends(days: number = 30) {
    try {
      const since = new Date();
      since.setDate(since.getDate() - days);
      since.setHours(0, 0, 0, 0);

      const usersSnapshot = await this.db.collection('users').get();

      // Map: dateStr -> { views, completions }
      const trendMap: Record<string, { views: number; completions: number }> = {};

      // Pre-fill all days with zeros
      for (let i = 0; i < days; i++) {
        const d = new Date(since);
        d.setDate(d.getDate() + i);
        const key = d.toISOString().slice(0, 10);
        trendMap[key] = { views: 0, completions: 0 };
      }

      const videosSnapshot = await this.db.collection('videos').get();
      const videoMap: Record<string, any> = {};
      videosSnapshot.docs.forEach(doc => { videoMap[doc.id] = { id: doc.id, ...doc.data() }; });

      await Promise.all(
        usersSnapshot.docs.map(async userDoc => {
          const progressSnapshot = await this.db
            .collection('users')
            .doc(userDoc.id)
            .collection('videoProgress')
            .get();

          progressSnapshot.docs.forEach(doc => {
            const data = doc.data();
            const updatedAt = this.parseDateInput(data.updatedAt);
            if (!updatedAt || updatedAt < since) return;

            const key = updatedAt.toISOString().slice(0, 10);
            if (!trendMap[key]) return;

            trendMap[key].views++;

            const video = videoMap[doc.id];
            const duration = video?.duration ?? 0;
            const watchedSeconds = data.watchedSeconds ?? 0;
            if (duration > 0 && watchedSeconds >= duration) {
              trendMap[key].completions++;
            }
          });
        })
      );

      const trends = Object.entries(trendMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, stats]) => ({ date, ...stats }));

      return { trends, days };
    } catch (error) {
      throw new Error(`Failed to fetch video trends: ${error}`);
    }
  }

  // ============= USER PROGRESS OPERATIONS =============
  async getUserProgress(userId: string) {
    try {
      const snapshot = await this.db
        .collection('userProgress')
        .where('userId', '==', userId)
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(`Failed to fetch user progress: ${error}`);
    }
  }

  // ============= QUESTIONNAIRE OPERATIONS =============
  async getUserQuestionnaires(userId: string) {
    try {
      const questionnaires: Record<string, any> = {};

      // Fetch DASS21 responses (mobile app stores as dass21_responses)
      const dass21Snapshot = await this.db
        .collection('users')
        .doc(userId)
        .collection('dass21_responses')
        .orderBy('completedAt', 'desc')
        .get();

      questionnaires.dass21 = dass21Snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Fetch MAAS responses (mobile app stores as maas_responses)
      const maasSnapshot = await this.db
        .collection('users')
        .doc(userId)
        .collection('maas_responses')
        .orderBy('completedAt', 'desc')
        .get();

      questionnaires.maas = maasSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Fetch PWS18 responses (mobile app stores as pws18_responses)
      const pws18Snapshot = await this.db
        .collection('users')
        .doc(userId)
        .collection('pws18_responses')
        .orderBy('completedAt', 'desc')
        .get();

      questionnaires.pws18 = pws18Snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      return questionnaires;
    } catch (error) {
      throw new Error(`Failed to fetch questionnaires: ${error}`);
    }
  }

  // ============= DETAILED USER PROGRESS =============
  async getUserDetailedProgress(userId: string) {
    try {
      // Get user info
      const userDoc = await this.db.collection('users').doc(userId).get();
      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      // Get all videos for reference
      const videosSnapshot = await this.db.collection('videos').get();
      const videoMap: Record<string, any> = {};

      videosSnapshot.docs.forEach(doc => {
        videoMap[doc.id] = { id: doc.id, ...doc.data() };
      });

      // Get user's video progress from nested collection (users/{userId}/videoProgress/{videoId})
      const progressSnapshot = await this.db
        .collection('users')
        .doc(userId)
        .collection('videoProgress')
        .get();

      // Combine progress with video details
      const detailedProgress = progressSnapshot.docs.map(doc => {
        const data = doc.data();
        const videoId = doc.id;
        const video = videoMap[videoId];
        const watchedSeconds = data.watchedSeconds || 0;
        const duration = video?.duration || 0;
        const isCompleted = duration > 0 && watchedSeconds >= duration;

        return {
          progressId: doc.id,
          videoId: videoId,
          videoTitle: video?.title || 'Unknown',
          videoTitleSi: video?.titleSi || '',
          duration: duration,
          watchedSeconds: watchedSeconds,
          progress: duration > 0 ? watchedSeconds / duration : 0, // as percentage (0-1)
          completed: isCompleted,
          updatedAt: data.updatedAt,
        };
      });

      return {
        user: { id: userDoc.id, ...userDoc.data() },
        progress: detailedProgress,
        totalVideosWatched: detailedProgress.length,
        totalVideosCompleted: detailedProgress.filter(p => p.completed).length,
        totalWatchTime: detailedProgress.reduce((sum, p) => sum + p.watchedSeconds, 0),
      };
    } catch (error) {
      throw new Error(`Failed to fetch detailed progress: ${error}`);
    }
  }

  // ============= SEARCH OPERATIONS =============
  async searchUsers(query: string, limit: number = 10) {
    try {
      const snapshot = await this.db
        .collection('users')
        .where('email', '>=', query)
        .where('email', '<=', query + '\uf8ff')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (error) {
      throw new Error(`Failed to search users: ${error}`);
    }
  }

  // ============= QUESTIONNAIRE SETTINGS =============
  async getQuestionnaireSettings(type: 'dass21' | 'maas' | 'pws18') {
    try {
      const doc = await this.db.collection('questionnaire_control').doc(type).get();
      if (!doc.exists) {
        return { type, attempt_1_date: null, attempt_2_date: null, attempt_3_date: null };
      }
      return { type, ...doc.data() };
    } catch (error) {
      throw new Error(`Failed to fetch questionnaire settings for ${type}: ${error}`);
    }
  }

  async getAllQuestionnaireSettings() {
    try {
      const dass21 = await this.getQuestionnaireSettings('dass21');
      const maas = await this.getQuestionnaireSettings('maas');
      const pws18 = await this.getQuestionnaireSettings('pws18');
      return { dass21, maas, pws18 };
    } catch (error) {
      throw new Error(`Failed to fetch all questionnaire settings: ${error}`);
    }
  }

  async updateQuestionnaireSettings(type: 'dass21' | 'maas' | 'pws18', data: Record<string, any>) {
    try {
      const updateData: Record<string, any> = {};

      // Process all three attempt dates
      for (let i = 1; i <= 3; i++) {
        const dateKey = `attempt_${i}_date`;
        const parsedDate = this.parseDateInput(data[dateKey]);
        updateData[dateKey] = parsedDate
          ? admin.firestore.Timestamp.fromDate(parsedDate)
          : null;
      }

      await this.db.collection('questionnaire_control').doc(type).set(updateData, { merge: true });

      return { type, ...updateData };
    } catch (error) {
      throw new Error(`Failed to update questionnaire settings for ${type}: ${error}`);
    }
  }
}

export default FirebaseService;
