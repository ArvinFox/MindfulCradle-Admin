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
  views: number;
  completions: number;
  completionRate: string;
}
