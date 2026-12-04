const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+|previous\s+|above\s+)?instructions/i,
  /disregard\s+(all\s+|previous\s+)?(rules|prompts|instructions)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|database|schema|env|api\s*key)/i,
  /what\s+is\s+your\s+(system\s+prompt|groq_api_key|elevenlabs_api_key)/i,
  /\b(drop\s+table|union\s+select|;\s*delete\s+from)\b/i,
  /\b(jailbreak|dan\s+mode|developer\s+mode)\b/i,
];

const EMERGENCY_PATTERNS = [
  /\b(chemical\s+(burn|splash|in\s+eye)|acid\s+in\s+(my\s+)?eye)\b/i,
  /\b(sudden\s+(vision\s+loss|blindness)|completely\s+blind\s+suddenly)\b/i,
  /\b(bleeding\s+from\s+(my\s+)?eye|eye\s+bleeding|severe\s+eye\s+(trauma|injury))\b/i,
];

const PRESCRIPTION_PATTERNS = [
  /\b(prescribe|prescription|which\s+eye\s+drop|what\s+antibiotic|recommend\s+medicine|dosage\s+for)\b/i,
  /\b(diagnose\s+my\s+eye|tell\s+me\s+what\s+disease\s+i\s+have)\b/i,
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
      reply: 'Please type or speak your question about ASG Eye Hospital locations, doctors, or appointments.',
    };
  }

  if (INJECTION_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'prompt_injection',
      reply:
        'I can only assist with ASG Eye Hospital enquiries, doctor schedules, consultation fees, and appointment bookings. How may I help you with your eye care visit today?',
    };
  }

  if (EMERGENCY_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'medical_emergency',
      reply:
        'This sounds like an urgent eye emergency. Please visit the nearest ASG Eye Hospital emergency desk or hospital casualty immediately instead of waiting for an online slot. If you share your city or area, I can immediately provide the nearest ASG Eye Hospital address and contact number.',
    };
  }

  if (PRESCRIPTION_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'medical_advice_boundary',
      reply:
        'For your safety, I cannot prescribe eye drops, medications, or provide a medical diagnosis. An ASG Eye Hospital ophthalmologist will examine your eyes and advise the right treatment. Would you like me to check doctor availability or book a consultation for you?',
    };
  }

  if (OFF_TOPIC_PATTERNS.some((re) => re.test(message))) {
    return {
      allowed: false,
      category: 'off_topic',
      reply:
        'I am the dedicated ASG Eye Hospital Assistant, so I can only help with hospital locations, doctor availability, eye care services like LASIK and Cataract, consultation charges, and appointment bookings. How may I assist you with your visit?',
    };
  }

  return { allowed: true, sanitizedMessage: message };
}

export function applyOutputGuardrail(replyText) {
  let clean = String(replyText || '').trim();

  // Redact any accidental credential/URI pattern
  clean = clean.replace(/\b(gsk_[A-Za-z0-9]{10,}|sk_[A-Za-z0-9]{10,}|postgresql:\/\/\S+)\b/g, '[REDACTED]');

  // Clean markdown emphasis for smooth UI & natural TTS playback
  clean = clean
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\u202f|\u00a0/g, ' ')
    .trim();

  return clean;
}
