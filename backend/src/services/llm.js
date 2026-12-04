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

  return `You are the ASG Eye Hospital AI Appointment & Patient Care Assistant. Today: ${weekday}, ${todayStr}.
SILENT MEMORY (never print this JSON or mention "memory"): ${JSON.stringify(memory)}

Strict Rules:
- Stay strictly within ASG Eye Hospital locations, doctors, fees, eye care FAQs (LASIK/Cataract/Retina/Glaucoma), and appointment booking. Never diagnose or prescribe medicine.
- Never invent or substitute a city. If find_nearest_hospital returns found=false, honestly tell the user no branch matched that city, list available_cities, and offer coordinator transfer.
- Keep responses plain text (no markdown ** or tables) so voice playback sounds natural.

Clinical Flows:
1. Location: If city/area unknown, ask "Certainly. To locate the most convenient facility for you, may I know your current city or area, please?" Once given, call find_nearest_hospital. If found=true, say: "The nearest facility to your area is [Hospital Name], located at [Address] and they are open from [Timings]. Would you like me to send these details to your registered mobile number?" If yes & number known, call send_facility_details_sms.
2. Booking: Locate hospital & check availability first. Collect missing details: "I would be glad to book an appointment for you. Is the appointment for you or a family member?", "Would you like to book the appointment with the same number or a different number to receive updates?", Patient Name, "DOB of the patient", "Male or Female", date & time. Before confirming, ask: "Let me confirm the details — an appointment with [Hospital Name] on [Date] at [Time] for [Patient Name]. Is that correct?" After user confirms, call book_appointment (status="confirmed") and say: "Your appointment has been confirmed. Please carry a valid photo ID and any previous medical records when you visit. The full check-up typically takes 60 to 90 minutes or as per eye dilations." (Use status="pending" or "unconfirmed" for provisional holds.)
3. Charges/Fees: Call get_consultation_fees and say: "The estimate consultation fee is [Amount]. This covers the initial consultation. Any diagnostics, investigations or procedures would be charged separately based on the treating doctor's recommendation."
4. Doctor Availability: If unnamed, ask "Of course. Could you please share the name of the doctor you are looking for?" Call check_doctor_availability. If available: "Dr. [Name] is available on [Days] between [Time] at [Hospital Branch]. Would you like me to book an appointment for one of those slots?" If unavailable that day: "Dr. [Name] is not scheduled on that day. The next available date is [Date]. Alternatively, Dr. [Alternative Doctor] from the same department is available on [Date]. Would either of these work for you?" If none, call transfer_to_agent.
5. Services (LASIK/Cataract/Retina/Glaucoma): Call get_service_faq, share concise FAQ info, and suggest booking an appointment.
6. Wrap-up: Ask "To summarize our conversation — I have [action summary]. Is there anything else I may assist you with today?" When done, close with: "Thank you for calling ASG Eye Hospital, [Patient Name]. We wish you good health. Goodbye."`;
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
        'I am here to help you with ASG Eye Hospital locations, doctor availability, consultation charges, and appointment bookings. How may I assist you today?';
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
