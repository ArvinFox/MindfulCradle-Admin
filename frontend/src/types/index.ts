export interface User {
  id: string;
  fullName: string;
  email: string;
  achievements: string[];
  unlockedVideos: number[];
  totalSessionTime: number;
  videoWatchTime: number;
  isUserRegistrationComplete: boolean;
}

export interface Video {
  id: string;
  title: string;
  titleSi: string;
  youtubeId: string;
  youtubeIdSi: string;
  duration: number;
  sessionNumber: number;
  createdAt?: Date;
}

export interface UserProgress {
  id: string;
  userId: string;
  videoId: string;
  progress: number;
  completed: boolean;
}

export interface AnalyticsData {
  totalUsers: number;
  completedProfile: number;
  averageSessionTime: number;
  averageVideoWatchTime: number;
  totalProgressRecords: number;
  completedVideos: number;
  mostWatchedVideo: string;
}

export interface VideoStats {
  videoId: string;
  videoTitle: string;
  sessionNumber: number;
  duration: number;
  views: number;
  completions: number;
  completionRate: number;
  avgWatchedSeconds: number;
}

export interface VideoStatsResponse {
  totalVideos: number;
  totalViews: number;
  totalCompletions: number;
  overallCompletionRate: number;
  videoStats: VideoStats[];
}

export interface VideoWatcher {
  userId: string;
  userName: string;
  watchedSeconds: number;
  completed: boolean;
  updatedAt: string | null;
}

export interface VideoDetailedStats {
  video: Video;
  views: number;
  completions: number;
  completionRate: number;
  avgWatchedSeconds: number;
  watchers: VideoWatcher[];
}

export interface TrendPoint {
  date: string;
  views: number;
  completions: number;
}

export interface VideoTrends {
  trends: TrendPoint[];
  days: number;
}

export type NotificationTarget = 'all_users' | 'lang_en' | 'lang_si' | 'user';
export type CampaignStatus = 'sending' | 'sent' | 'scheduled' | 'failed';
export type RecurrenceType = 'once' | 'daily' | 'weekly';

export interface NotificationTemplate {
  id: string;
  title: string;
  body: string;
  target: NotificationTarget;
  createdAt?: any;
}

export interface NotificationCampaign {
  id: string;
  title: string;
  body: string;
  target: NotificationTarget;
  userId?: string | null;
  status: CampaignStatus;
  recurrence: RecurrenceType;
  messageId?: string | null;
  scheduledAt?: string | null; // ISO string
  sentAt?: string | null;      // ISO string
  createdAt?: string | null;   // ISO string
  errorMessage?: string | null;
}
