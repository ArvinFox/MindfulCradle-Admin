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

// Get video statistics
router.get('/videos', async (req: Request, res: Response) => {
  try {
    const stats = await getService().getVideoStats();
    res.json(stats);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
