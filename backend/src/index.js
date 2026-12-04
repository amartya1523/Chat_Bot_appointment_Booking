import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { ensureDatabaseInitialized } from './db/index.js';
import appointmentsRouter from './routes/appointments.js';
import chatRouter from './routes/chat.js';
import speechRouter from './routes/speech.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'asg-appointment-backend' });
});

app.use('/api', appointmentsRouter);
app.use('/api/chat', chatRouter);
app.use('/api/speech', speechRouter);

async function start() {
  await ensureDatabaseInitialized();
  app.listen(PORT, () => {
    console.log(`ASG Appointment Backend listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
