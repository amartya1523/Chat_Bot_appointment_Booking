import { Router } from 'express';
import multer from 'multer';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.get('/config', (_req, res) => {
  res.json({
    elevenlabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY),
    whisperConfigured: Boolean(process.env.GROQ_API_KEY),
  });
});

router.post('/tts', async (req, res) => {
  const { text, voiceId } = req.body || {};
  if (!text || String(text).trim() === '') {
    return res.status(400).json({ error: 'Text is required for TTS.' });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return res.json({ fallback: true, reason: 'ELEVENLABS_API_KEY not configured' });
  }

  const targetVoiceId = voiceId || process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
  const cleanText = String(text).replace(/[*_#`]/g, '').slice(0, 1200);

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(targetVoiceId)}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: 'eleven_flash_v2_5',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      const errBody = await response.text();
      console.warn(`ElevenLabs TTS failed (${response.status}):`, errBody);
      return res.json({ fallback: true, reason: `ElevenLabs status ${response.status}` });
    }

    const audioBuffer = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audioBuffer.length);
    return res.send(audioBuffer);
  } catch (err) {
    console.warn('ElevenLabs TTS exception:', err.message);
    return res.json({ fallback: true, reason: err.message });
  }
});

router.post('/stt', upload.single('audio'), async (req, res) => {
  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'GROQ_API_KEY is not configured for server STT.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Audio file is required.' });
    }

    const formData = new FormData();
    const audioBlob = new Blob([req.file.buffer], {
      type: req.file.mimetype || 'audio/webm',
    });
    formData.append('file', audioBlob, req.file.originalname || 'speech.webm');
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('language', 'en');

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText });
    }

    const data = await response.json();
    res.json({ text: data.text || '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
