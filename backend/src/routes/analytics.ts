import { Router, Request, Response } from 'express';
import FirebaseService from '../services/FirebaseService';

const router = Router();

// Lazy initialize service on first request
let firebaseService: FirebaseService | null = null;
const getService = () => {
  if (!firebaseService) {
    firebaseService = new FirebaseService();
  }
  return firebaseService;
};

// Get user analytics overview
router.get('/overview', async (req: Request, res: Response) => {
  try {
    const analytics = await getService().getUserAnalytics();
    res.json(analytics);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get video statistics (all videos)
router.get('/videos', async (req: Request, res: Response) => {
  try {
    const stats = await getService().getVideoStats();
    res.json(stats);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get detailed stats for a single video (watchers list)
router.get('/videos/:videoId', async (req: Request, res: Response) => {
  try {
    const stats = await getService().getVideoDetailedStats(req.params.videoId);
    res.json(stats);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get view/completion trends over N days
router.get('/video-trends', async (req: Request, res: Response) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const trends = await getService().getVideoTrends(days);
    res.json(trends);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
