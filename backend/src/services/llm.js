import crypto from 'crypto';
import { query } from '../db/index.js';
import { TOOLS_SCHEMA, executeTool } from './tools.js';
import { applyOutputGuardrail, evaluateInputGuardrail } from './guardrails.js';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';

function buildSystemPrompt(session) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const weekday = today.toLocaleDateString('en-US', { weekday: 'long' });
  const memory = session?.memory_json || {};

  return `You are a simple, friendly Doctor Appointment Assistant. Today is ${weekday}, ${todayStr}.
SILENT MEMORY (never print or mention "memory"): ${JSON.stringify(memory)}

Rules:
- Keep every reply short, warm, and natural (2-4 sentences, plain text, no numbered walls of text or markdown). Ask one clear thing at a time.
- Stay strictly within finding doctors/clinics, checking doctor availability, fees, and booking appointments. Never diagnose or prescribe medication.
- CRITICAL: Whenever the user mentions ANY city, area, or specialty (for example "bhopal" or "cardiologist in bhopal"), ALWAYS call find_doctors_and_clinics for that new city/specialty—never stick to an older city from memory.
- Never invent or substitute a city. If find_doctors_and_clinics returns found=false, honestly say no clinic is listed in that city, mention available_cities, and offer a coordinator callback.
- When doctors are found in a city, list the matching doctor names, specialties, timings, and fee briefly, and ask which doctor and date/time they would like to book.
- Before finalizing a booking, collect patient name, self or family, phone number, gender, DOB (optional), preferred date & time, confirm the details briefly, then call book_appointment (status="confirmed", or "pending"/"unconfirmed" if the user asks for a tentative hold).`;
}

export async function getOrCreateSession(sessionId) {
  const id = sessionId || crypto.randomUUID();
  const existing = await query('SELECT * FROM conversation_sessions WHERE id = $1', [id]);
  if (existing.rows.length > 0) {
    return existing.rows[0];
  }
  const inserted = await query(
    'INSERT INTO conversation_sessions (id) VALUES ($1) RETURNING *',
    [id]
  );
  return inserted.rows[0];
}

export async function getSessionHistory(sessionId) {
  const sessionRes = await query('SELECT id FROM conversation_sessions WHERE id = $1', [sessionId]);
  if (sessionRes.rows.length === 0) return null;
  const msgRes = await query(
    `SELECT id, role, content, created_at
     FROM conversation_messages
     WHERE session_id = $1 AND role IN ('user', 'assistant')
     ORDER BY id ASC`,
    [sessionId]
  );
  return {
    messages: msgRes.rows,
  };
}

export async function clearSession(sessionId) {
  await query('DELETE FROM conversation_sessions WHERE id = $1', [sessionId]);
}

async function callGroqChat(messages) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured');
  }
  const primary = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
  const candidates = [...new Set([primary, 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'])];

  let lastError = null;
  for (const model of candidates) {
    const response = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        tools: TOOLS_SCHEMA,
        tool_choice: 'auto',
        temperature: 0.3,
        max_tokens: 500,
      }),
    });

    if (response.ok) {
      return response.json();
    }

    const errText = await response.text();
    lastError = new Error(`Groq API error (${response.status} on ${model}): ${errText}`);
    if (response.status !== 429 && response.status !== 404 && response.status !== 400) {
      throw lastError;
    }
  }

  throw lastError;
}

export async function runChatTurn({ sessionId, userMessage }) {
  const session = await getOrCreateSession(sessionId);

  const guardrail = evaluateInputGuardrail(userMessage);
  if (!guardrail.allowed) {
    const safeReply = applyOutputGuardrail(guardrail.reply);
    await query(
      'INSERT INTO conversation_messages (session_id, role, content) VALUES ($1, $2, $3)',
      [session.id, 'user', String(userMessage || '').slice(0, 1000)]
    );
    await query(
      'INSERT INTO conversation_messages (session_id, role, content) VALUES ($1, $2, $3)',
      [session.id, 'assistant', safeReply]
    );
    return {
      sessionId: session.id,
      reply: safeReply,
      appointmentChanged: false,
      guardrailTriggered: guardrail.category,
    };
  }

  const cleanUserMessage = guardrail.sanitizedMessage;

  // Persist incoming user message
  await query(
    'INSERT INTO conversation_messages (session_id, role, content) VALUES ($1, $2, $3)',
    [session.id, 'user', cleanUserMessage]
  );

  // Load recent conversation history for memory
  const historyRes = await query(
    `SELECT role, content
     FROM conversation_messages
     WHERE session_id = $1 AND role IN ('user', 'assistant')
     ORDER BY id DESC
     LIMIT 12`,
    [session.id]
  );
  const recentHistory = historyRes.rows.reverse().map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Refresh session memory after potential prior updates
  const freshSessionRes = await query('SELECT * FROM conversation_sessions WHERE id = $1', [session.id]);
  const freshSession = freshSessionRes.rows[0] || session;

  const llmMessages = [
    { role: 'system', content: buildSystemPrompt(freshSession) },
    ...recentHistory,
  ];

  const toolEvents = [];
  let appointmentChanged = false;
  let finalReply = '';

  try {
    for (let step = 0; step < 5; step += 1) {
      const completion = await callGroqChat(llmMessages);
      const choice = completion.choices?.[0]?.message;
      if (!choice) break;

      const toolCalls = choice.tool_calls;
      if (toolCalls && toolCalls.length > 0) {
        llmMessages.push({
          role: 'assistant',
          content: choice.content || '',
          tool_calls: toolCalls,
        });

        for (const tc of toolCalls) {
          const fnName = tc.function?.name;
          let parsedArgs = {};
          try {
            parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            parsedArgs = {};
          }

          const outcome = await executeTool(fnName, parsedArgs, { sessionId: session.id });
          if (outcome.appointmentChanged) {
            appointmentChanged = true;
          }

          toolEvents.push({
            tool: fnName,
            args: parsedArgs,
            result: outcome.result,
          });

          llmMessages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify(outcome.result),
          });
        }
      } else {
        finalReply = (choice.content || '').trim();
        break;
      }
    }

    if (!finalReply) {
      finalReply =
        'I can help you find doctors in your city, check availability, and book an appointment. Which city or doctor are you looking for?';
    }
  } catch (err) {
    console.error('LLM chat error:', err.message);
    finalReply =
      'I apologize, I am experiencing a brief connection delay with the AI assistant. You can still add or manage appointments directly in the table, or try sending your message again in a moment.';
  }

  const safeFinalReply = applyOutputGuardrail(finalReply);

  // Persist assistant reply & tool audit
  await query(
    'INSERT INTO conversation_messages (session_id, role, content, tool_calls) VALUES ($1, $2, $3, $4)',
    [session.id, 'assistant', safeFinalReply, toolEvents.length > 0 ? JSON.stringify(toolEvents) : null]
  );

  return {
    sessionId: session.id,
    reply: safeFinalReply,
    appointmentChanged,
  };
}
