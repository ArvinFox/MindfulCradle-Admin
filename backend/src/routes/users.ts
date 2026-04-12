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

// Get all users with pagination
router.get('/', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const startAfter = req.query.startAfter as string;
    const result = await getService().getUsers(limit, startAfter);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Search users - must come before /:id to avoid conflicts
router.get('/search/:query', async (req: Request, res: Response) => {
  try {
    const results = await getService().searchUsers(req.params.query);
    res.json(results);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get user's detailed progress (videos + watch times) - must come before /:id
router.get('/:id/detailed-progress', async (req: Request, res: Response) => {
  try {
    const progress = await getService().getUserDetailedProgress(req.params.id);
    res.json(progress);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get user's questionnaire results - must come before /:id
router.get('/:id/questionnaires', async (req: Request, res: Response) => {
  try {
    const questionnaires = await getService().getUserQuestionnaires(req.params.id);
    res.json(questionnaires);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get user by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getService().getUserById(req.params.id);
    res.json(user);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Update user
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const updated = await getService().updateUser(req.params.id, req.body);
    res.json(updated);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Delete user
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const result = await getService().deleteUser(req.params.id);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Search users
router.get('/search/:query', async (req: Request, res: Response) => {
  try {
    const results = await getService().searchUsers(req.params.query);
    res.json(results);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
