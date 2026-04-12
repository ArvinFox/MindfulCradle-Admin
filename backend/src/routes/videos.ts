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

// Get all videos
router.get('/', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const videos = await getService().getVideos(limit);
    res.json(videos);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get video by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const video = await getService().getVideoById(req.params.id);
    res.json(video);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Create new video
router.post('/', async (req: Request, res: Response) => {
  try {
    const { title, titleSi, youtubeId, youtubeIdSi, duration, sessionNumber } = req.body;

    if (!title || !youtubeId || !duration || sessionNumber === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const video = await getService().createVideo({
      title,
      titleSi: titleSi || '',
      youtubeId,
      youtubeIdSi: youtubeIdSi || '',
      duration,
      sessionNumber,
      createdAt: new Date(),
    });

    res.status(201).json(video);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Update video
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const video = await getService().updateVideo(req.params.id, req.body);
    res.json(video);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Delete video
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const result = await getService().deleteVideo(req.params.id);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
