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

// Get all questionnaire settings
router.get('/settings', async (req: Request, res: Response) => {
  try {
    const settings = await getService().getAllQuestionnaireSettings();
    res.json(settings);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Get specific questionnaire settings
router.get('/settings/:type', async (req: Request, res: Response) => {
  try {
    const type = req.params.type as 'dass21' | 'maas' | 'pws18';
    if (!['dass21', 'maas', 'pws18'].includes(type)) {
      return res.status(400).json({ error: 'Invalid questionnaire type' });
    }
    const settings = await getService().getQuestionnaireSettings(type);
    res.json(settings);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// Update questionnaire settings
router.put('/settings/:type', async (req: Request, res: Response) => {
  try {
    const type = req.params.type as 'dass21' | 'maas' | 'pws18';
    if (!['dass21', 'maas', 'pws18'].includes(type)) {
      return res.status(400).json({ error: 'Invalid questionnaire type' });
    }
    const updated = await getService().updateQuestionnaireSettings(type, req.body);
    res.json(updated);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
