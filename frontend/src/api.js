const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      errMsg = data.error || errMsg;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }

  return res.json();
}

export function fetchHospitals() {
  return request('/hospitals');
}

export function fetchDoctors(hospitalId) {
  const qs = hospitalId ? `?hospitalId=${encodeURIComponent(hospitalId)}` : '';
  return request(`/doctors${qs}`);
}

export function fetchAppointments(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v && v !== 'all') params.set(k, v);
  });
  const qs = params.toString();
  return request(`/appointments${qs ? `?${qs}` : ''}`);
}

export function createAppointment(payload) {
  return request('/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAppointment(id, payload) {
  return request(`/appointments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAppointment(id) {
  return request(`/appointments/${id}`, {
    method: 'DELETE',
  });
}

export function sendChatMessage(sessionId, message) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({ sessionId, message }),
  });
}

export function fetchChatSession(sessionId) {
  return request(`/chat/session/${encodeURIComponent(sessionId)}`);
}

export function clearChatSession(sessionId) {
  return request(`/chat/session/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export async function requestSpeechAudio(text) {
  const res = await fetch(`${API_BASE}/speech/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('audio/')) {
    const blob = await res.blob();
    return { audioUrl: URL.createObjectURL(blob), fallback: false };
  }

  const data = await res.json().catch(() => ({ fallback: true }));
  return { fallback: true, reason: data.reason || 'TTS unavailable' };
}

export async function transcribeAudioBlob(blob) {
  const formData = new FormData();
  formData.append('audio', blob, 'recording.webm');
  const res = await fetch(`${API_BASE}/speech/stt`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Transcription failed');
  }
  return res.json();
}
