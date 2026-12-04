import { Router } from 'express';
import { clearSession, getSessionHistory, runChatTurn } from '../services/llm.js';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    if (!message || String(message).trim() === '') {
      return res.status(400).json({ error: 'Message is required.' });
    }

    const result = await runChatTurn({
      sessionId,
      userMessage: String(message).trim(),
    });

    res.json(result);
  } catch (err) {
    console.error('Chat route error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/session/:sessionId', async (req, res) => {
  try {
    const data = await getSessionHistory(req.params.sessionId);
    if (!data) {
      return res.json({ session: null, messages: [] });
    }
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/session/:sessionId', async (req, res) => {
  try {
    await clearSession(req.params.sessionId);
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
