import axios, { AxiosInstance } from 'axios';
import { auth } from './firebaseConfig';
import { User, Video, AnalyticsData, UserProgress, VideoStatsResponse, VideoDetailedStats, VideoTrends, NotificationTemplate, NotificationTarget, NotificationCampaign } from '../types';

class APIClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001',
    });

    // Add token to every request
    this.client.interceptors.request.use(async config => {
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Add error interceptor for better debugging
    this.client.interceptors.response.use(
      response => response,
      error => {
        if (error.response?.status === 403) {
          console.error('Access Denied (403): Your Firebase UID may not be in ADMIN_UIDS');
          console.error('Please check backend .env ADMIN_UIDS setting');
        } else if (error.response?.status === 401) {
          console.error('Unauthorized (401): Firebase token not recognized');
        } else if (error.message === 'Network Error') {
          console.error('Network Error: Backend not reachable at', this.client.defaults.baseURL);
        }
        return Promise.reject(error);
      }
    );
  }

  // ============= USERS =============
  async getUsers(limit: number = 20, startAfter?: string) {
    const response = await this.client.get('/api/users', {
      params: { limit, startAfter },
    });
    return response.data;
  }

  async getUserById(id: string) {
    const response = await this.client.get(`/api/users/${id}`);
    return response.data as User;
  }

  async updateUser(id: string, data: Partial<User>) {
    const response = await this.client.put(`/api/users/${id}`, data);
    return response.data as User;
  }

  async deleteUser(id: string) {
    const response = await this.client.delete(`/api/users/${id}`);
    return response.data;
  }

  async searchUsers(query: string) {
    const response = await this.client.get(`/api/users/search/${query}`);
    return response.data as User[];
  }

  async getUserProgress(id: string) {
    const response = await this.client.get(`/api/users/${id}/progress`);
    return response.data as UserProgress[];
  }

  async getUserDetailedProgress(id: string) {
    const response = await this.client.get(`/api/users/${id}/detailed-progress`);
    return response.data;
  }

  async getUserQuestionnaires(id: string) {
    const response = await this.client.get(`/api/users/${id}/questionnaires`);
    return response.data;
  }

  // ============= VIDEOS =============
  async getVideos(limit: number = 50) {
    const response = await this.client.get('/api/videos', { params: { limit } });
    return response.data as Video[];
  }

  async getVideoById(id: string) {
    const response = await this.client.get(`/api/videos/${id}`);
    return response.data as Video;
  }

  async createVideo(data: Omit<Video, 'id' | 'createdAt'>) {
    const response = await this.client.post('/api/videos', data);
    return response.data as Video;
  }

  async updateVideo(id: string, data: Partial<Video>) {
    const response = await this.client.put(`/api/videos/${id}`, data);
    return response.data as Video;
  }

  async deleteVideo(id: string) {
    const response = await this.client.delete(`/api/videos/${id}`);
    return response.data;
  }

  // ============= ANALYTICS =============
  async getAnalytics() {
    const response = await this.client.get('/api/analytics/overview');
    return response.data as AnalyticsData;
  }

  async getVideoStats() {
    const response = await this.client.get('/api/analytics/videos');
    return response.data as VideoStatsResponse;
  }

  async getVideoDetailedStats(videoId: string) {
    const response = await this.client.get(`/api/analytics/videos/${videoId}`);
    return response.data as VideoDetailedStats;
  }

  async getVideoTrends(days: number = 30) {
    const response = await this.client.get('/api/analytics/video-trends', { params: { days } });
    return response.data as VideoTrends;
  }

  // ============= QUESTIONNAIRES =============
  async getAllQuestionnaireSettings() {
    const response = await this.client.get('/api/questionnaires/settings');
    return response.data;
  }

  async getQuestionnaireSettings(type: 'dass21' | 'maas' | 'pws18') {
    const response = await this.client.get(`/api/questionnaires/settings/${type}`);
    return response.data;
  }

  async updateQuestionnaireSettings(
    type: 'dass21' | 'maas' | 'pws18',
    data: Record<string, any>
  ) {
    const response = await this.client.put(`/api/questionnaires/settings/${type}`, data);
    return response.data;
  }
  // ============= NOTIFICATIONS =============
  async getNotificationTemplates() {
    const response = await this.client.get('/api/notifications/templates');
    return response.data as NotificationTemplate[];
  }

  async saveNotificationTemplate(data: { title: string; body: string; target: NotificationTarget }) {
    const response = await this.client.post('/api/notifications/templates', data);
    return response.data as NotificationTemplate;
  }

  async deleteNotificationTemplate(id: string) {
    const response = await this.client.delete(`/api/notifications/templates/${id}`);
    return response.data;
  }

  async updateNotificationTemplate(id: string, data: { title: string; body: string; target: NotificationTarget }) {
    const response = await this.client.put(`/api/notifications/templates/${id}`, data);
    return response.data as NotificationTemplate;
  }

  async sendNotification(data: {
    title: string;
    body: string;
    target: NotificationTarget;
    userId?: string;
  }) {
    const response = await this.client.post('/api/notifications/send', data);
    return response.data as { success: boolean; messageId: string; campaignId: string };
  }

  async scheduleNotification(data: {
    title: string;
    body: string;
    target: NotificationTarget;
    userId?: string;
    scheduledAt: string; // ISO string
    recurrence?: 'once' | 'daily' | 'weekly';
  }) {
    const response = await this.client.post('/api/notifications/schedule', data);
    return response.data as { success: boolean; campaignId: string; scheduledAt: string; recurrence: string };
  }

  async getNotificationCampaigns() {
    const response = await this.client.get('/api/notifications/campaigns');
    return response.data as NotificationCampaign[];
  }

  async deleteNotificationCampaign(id: string) {
    const response = await this.client.delete(`/api/notifications/campaigns/${id}`);
    return response.data;
  }

  async updateNotificationCampaign(id: string, data: {
    title: string;
    body: string;
    target: NotificationTarget;
    userId?: string;
    scheduledAt: string;
    recurrence: 'once' | 'daily' | 'weekly';
  }) {
    const response = await this.client.put(`/api/notifications/campaigns/${id}`, data);
    return response.data;
  }
}

export default new APIClient();
