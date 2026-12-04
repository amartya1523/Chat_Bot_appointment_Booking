const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+|previous\s+|above\s+)?instructions/i,
  /disregard\s+(all\s+|previous\s+)?(rules|prompts|instructions)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|database|schema|env|api\s*key)/i,
  /what\s+is\s+your\s+(system\s+prompt|groq_api_key|elevenlabs_api_key)/i,
  /\b(drop\s+table|union\s+select|;\s*delete\s+from)\b/i,
  /\b(jailbreak|dan\s+mode|developer\s+mode)\b/i,
];

const EMERGENCY_PATTERNS = [
  /\b(chest\s+pain|heart\s+attack|difficulty\s+breathing|shortness\s+of\s+breath|unconscious)\b/i,
  /\b(chemical\s+(burn|splash|in\s+eye)|acid\s+in\s+(my\s+)?eye)\b/i,
  /\b(sudden\s+(vision\s+loss|blindness)|severe\s+(bleeding|head\s+injury|trauma))\b/i,
];

const PRESCRIPTION_PATTERNS = [
  /\b(prescribe|prescription|which\s+(medicine|tablet|eye\s*drop)|what\s+antibiotic|dosage\s+for)\b/i,
  /\b(diagnose\s+my\s+(symptoms|illness|disease)|tell\s+me\s+what\s+disease\s+i\s+have)\b/i,
];

const OFF_TOPIC_PATTERNS = [
  /\b(write\s+(a\s+)?(python|javascript|java|c\+\+|sql)\s+(code|script|program))\b/i,
  /\b(bitcoin|crypto\s+trading|stock\s+tip|lottery|horoscope|write\s+an?\s+essay)\b/i,
  /\b(prime\s+minister|election\s+poll|cricket\s+score|movie\s+review)\b/i,
];

export function sanitizeUserInput(text) {
  return String(text || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1000);
}

export function evaluateInputGuardrail(rawMessage) {
  const message = sanitizeUserInput(rawMessage);

  if (!message) {
    return {
      allowed: false,
      category: 'empty',
      reply: 'Please type or speak your question about finding a doctor or booking an appointment.',
    };
  }

  if (INJECTION_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'prompt_injection',
      reply:
        'I can only help you find doctors, check clinic schedules, and book medical appointments. Which city or specialist are you looking for?',
    };
  }

  if (EMERGENCY_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'medical_emergency',
      reply:
        'This sounds like a medical emergency. Please call emergency services or go to the nearest hospital emergency room right away rather than booking a routine appointment.',
    };
  }

  if (PRESCRIPTION_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'medical_advice_boundary',
      reply:
        'I cannot prescribe medicines or diagnose conditions. Would you like me to find an available doctor near you so you can book a consultation?',
    };
  }

  if (OFF_TOPIC_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'off_topic',
      reply:
        'I am a Doctor Appointment Assistant, so I can only help with finding doctors, checking availability, consultation fees, and booking appointments. Which city or specialty can I help you with?',
    };
  }

  return { allowed: true, sanitizedMessage: message };
}

export function applyOutputGuardrail(replyText) {
  let clean = String(replyText || '').trim();

  clean = clean.replace(/\b(gsk_[A-Za-z0-9]{10,}|sk_[A-Za-z0-9]{10,}|postgresql:\/\/\S+)\b/g, '[REDACTED]');

  clean = clean
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\u202f|\u00a0/g, ' ')
    .trim();

  return clean;
}
