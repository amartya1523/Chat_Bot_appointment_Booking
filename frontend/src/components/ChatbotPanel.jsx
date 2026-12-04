import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Bot,
  CalendarCheck,
  HelpCircle,
  IndianRupee,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  clearChatSession,
  fetchChatSession,
  requestSpeechAudio,
  sendChatMessage,
  transcribeAudioBlob,
} from '../api.js';

const STORAGE_KEY = 'asg_chat_session_id';

// Tiny silent WAV to unlock HTMLAudioElement inside a user gesture
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const STARTER_TOPICS = [
  {
    icon: MapPin,
    title: 'Find Nearest Hospital',
    subtitle: 'Locate a branch by city or area',
    prompt: 'I want to find the nearest ASG Eye Hospital to my area.',
  },
  {
    icon: CalendarCheck,
    title: 'Book an Appointment',
    subtitle: 'Schedule for yourself or family',
    prompt: 'I would like to book an eye check-up appointment.',
  },
  {
    icon: Stethoscope,
    title: 'Doctor Availability',
    subtitle: 'Check specialist schedules & slots',
    prompt: 'I want to check doctor availability.',
  },
  {
    icon: IndianRupee,
    title: 'Consultation Charges',
    subtitle: 'Estimated fees & inclusions',
    prompt: 'What are the consultation charges?',
  },
  {
    icon: HelpCircle,
    title: 'LASIK & Cataract Info',
    subtitle: 'Procedures, recovery & screening',
    prompt: 'Tell me about LASIK and Cataract treatment.',
  },
];

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Namaste! Welcome to ASG Eye Hospital. I can help you locate our nearest branch, check doctor availability, share consultation fees, answer questions about LASIK or Cataract care, and book your appointment. Feel free to type or tap the microphone to speak.',
};

function createSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ChatbotPanel({ onAppointmentsUpdated }) {
  const [sessionId, setSessionId] = useState(() => {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
    const id = createSessionId();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  });

  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  // Voice Output (Auto TTS)
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioBlockedNote, setAudioBlockedNote] = useState('');
  const audioElRef = useRef(null);
  const activeObjectUrlRef = useRef(null);
  const audioUnlockedRef = useRef(false);

  // Voice Input (STT)
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchChatSession(sessionId)
      .then((data) => {
        if (!active) return;
        if (data.messages && data.messages.length > 0) {
          setMessages([WELCOME_MSG, ...data.messages]);
        } else {
          setMessages([WELCOME_MSG]);
        }
      })
      .catch(() => {
        // ignore initial load error
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Must be invoked synchronously inside a click/submit/tap handler
  function unlockAudioPlayback() {
    if (audioUnlockedRef.current) return;
    const el = audioElRef.current;
    if (!el) return;
    try {
      el.src = SILENT_WAV;
      el.muted = true;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          el.muted = false;
          audioUnlockedRef.current = true;
        }).catch(() => {
          el.muted = false;
        });
      }
    } catch {
      // ignore
    }
  }

  function stopSpeaking() {
    const el = audioElRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  async function speakText(text) {
    if (!text) return;
    stopSpeaking();
    setAudioBlockedNote('');
    setIsSpeaking(true);

    try {
      const result = await requestSpeechAudio(text);
      if (!result.fallback && result.audioUrl && audioElRef.current) {
        const el = audioElRef.current;
        activeObjectUrlRef.current = result.audioUrl;
        el.src = result.audioUrl;
        el.muted = false;

        el.onended = () => {
          if (activeObjectUrlRef.current) {
            URL.revokeObjectURL(activeObjectUrlRef.current);
            activeObjectUrlRef.current = null;
          }
          setIsSpeaking(false);
        };

        el.onerror = () => {
          fallbackSpeakBrowser(text);
        };

        try {
          await el.play();
          return;
        } catch (playErr) {
          // If ElevenLabs HTMLAudio playback was blocked, try speechSynthesis or notify
          if (playErr?.name === 'NotAllowedError') {
            setAudioBlockedNote('Click anywhere once to enable automatic voice playback.');
          }
          fallbackSpeakBrowser(text);
          return;
        }
      }
    } catch {
      // Fallback below
    }

    fallbackSpeakBrowser(text);
  }

  function fallbackSpeakBrowser(text) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      return;
    }
    try {
      const clean = String(text).replace(/[*_#`]/g, '');
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'en-IN';
      utterance.rate = 1.0;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }

  async function handleSend(textOverride) {
    unlockAudioPlayback();
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setInput('');
    setVoiceStatus('');
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const data = await sendChatMessage(sessionId, text);
      const botMsg = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (data.appointmentChanged && onAppointmentsUpdated) {
        onAppointmentsUpdated();
      }
      if (voiceEnabled) {
        speakText(data.reply);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Sorry, I could not reach the assistant right now: ${err.message}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function startListening() {
    unlockAudioPlayback();
    if (isListening) {
      stopListening();
      return;
    }

    stopSpeaking();
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.continuous = false;

      let finalTranscript = '';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceStatus('Listening... speak now');
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += `${transcript} `;
          } else {
            interim += transcript;
          }
        }
        setInput((finalTranscript + interim).trim());
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceStatus('Microphone permission denied.');
        } else {
          startMediaRecorderFallback();
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setVoiceStatus('');
        const cleaned = finalTranscript.trim();
        if (cleaned) {
          handleSend(cleaned);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } else {
      startMediaRecorderFallback();
    }
  }

  async function startMediaRecorderFallback() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size < 200) return;
        setIsTranscribing(true);
        setVoiceStatus('Transcribing your voice...');
        try {
          const { text } = await transcribeAudioBlob(blob);
          setVoiceStatus('');
          if (text && text.trim()) {
            handleSend(text.trim());
          }
        } catch (err) {
          setVoiceStatus(`Speech error: ${err.message}`);
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      setVoiceStatus('Recording... tap microphone again to send');
    } catch {
      setVoiceStatus('Microphone access is unavailable in this browser.');
      setIsListening(false);
    }
  }

  function stopListening() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
    setIsListening(false);
  }

  async function handleResetChat() {
    unlockAudioPlayback();
    stopSpeaking();
    try {
      await clearChatSession(sessionId);
    } catch {
      // ignore
    }
    const nextId = createSessionId();
    localStorage.setItem(STORAGE_KEY, nextId);
    setSessionId(nextId);
    setMessages([WELCOME_MSG]);
  }

  return (
    <div className="assistant-workspace">
      {/* Persistent audio element unlocked on user interaction for auto-TTS */}
      <audio ref={audioElRef} preload="auto" style={{ display: 'none' }} />

      {/* Left Concierge Studio Rail */}
      <aside className="assistant-rail card-surface">
        <div className="voice-orb-card">
          <div
            className={`voice-orb ${
              isListening ? 'orb-listening' : isSpeaking ? 'orb-speaking' : 'orb-idle'
            }`}
          >
            <AudioLines size={28} />
          </div>
          <h3>ASG Care Concierge</h3>
          <p className="orb-caption">
            {isListening
              ? 'Listening to your voice...'
              : isSpeaking
                ? 'Speaking response aloud...'
                : isTranscribing
                  ? 'Transcribing speech...'
                  : voiceEnabled
                    ? 'Auto-voice reply is active'
                    : 'Voice replies muted'}
          </p>

          <div className="rail-controls">
            <button
              type="button"
              className={`pill-toggle ${voiceEnabled ? 'on' : 'off'}`}
              onClick={() => {
                unlockAudioPlayback();
                if (voiceEnabled) stopSpeaking();
                setVoiceEnabled((v) => !v);
              }}
            >
              {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              <span>{voiceEnabled ? 'Auto-Speak ON' : 'Auto-Speak OFF'}</span>
            </button>

            <button
              type="button"
              className="pill-toggle neutral"
              onClick={handleResetChat}
            >
              <RotateCcw size={15} />
              <span>New Chat</span>
            </button>
          </div>
        </div>

        <div className="starter-section">
          <div className="starter-heading">Quick Enquiries</div>
          <div className="starter-list">
            {STARTER_TOPICS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  className="starter-item"
                  onClick={() => handleSend(item.prompt)}
                  disabled={sending}
                >
                  <div className="starter-icon">
                    <Icon size={16} />
                  </div>
                  <div className="starter-copy">
                    <strong>{item.title}</strong>
                    <span>{item.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="guardrail-note">
          <ShieldCheck size={16} />
          <span>
            Clinical safety guardrails active. For eye emergencies, please visit the nearest emergency center immediately.
          </span>
        </div>
      </aside>

      {/* Main Chat Conversation Canvas */}
      <section className="chat-stage card-surface">
        <div className="chat-stage-header">
          <div className="chat-stage-title">
            <div className="bot-badge">
              <Bot size={20} />
            </div>
            <div>
              <h2>ASG Eye Hospital Assistant</h2>
              <p>Type or speak naturally for locations, doctor slots &amp; bookings</p>
            </div>
          </div>

          {isSpeaking && (
            <button type="button" className="stop-speak-btn" onClick={stopSpeaking}>
              <VolumeX size={14} />
              <span>Stop Voice</span>
            </button>
          )}
        </div>

        <div className="chat-feed">
          {messages.map((msg) => (
            <div key={msg.id} className={`chat-row row-${msg.role}`}>
              <div className={`avatar-circle avatar-${msg.role}`}>
                {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
              </div>
              <div className="chat-bubble">
                <p>{msg.content}</p>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    className="replay-btn"
                    onClick={() => {
                      unlockAudioPlayback();
                      speakText(msg.content);
                    }}
                  >
                    <Volume2 size={12} />
                    <span>Replay</span>
                  </button>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="chat-row row-assistant">
              <div className="avatar-circle avatar-assistant">
                <Bot size={16} />
              </div>
              <div className="chat-bubble typing-indicator">
                <Sparkles size={15} className="spin-slow" />
                <span>Checking hospital desk...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {(voiceStatus || audioBlockedNote) && (
          <div className="voice-status-strip">
            <span>{voiceStatus || audioBlockedNote}</span>
          </div>
        )}

        <form
          className="chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <button
            type="button"
            className={`composer-mic ${isListening ? 'active' : ''}`}
            onClick={startListening}
            disabled={sending || isTranscribing}
            title={isListening ? 'Stop listening' : 'Tap to speak'}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <input
            type="text"
            placeholder={
              isListening
                ? 'Listening... speak clearly'
                : 'Ask about Bhopal or another city, doctor slots, fees, or book an appointment...'
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || isTranscribing}
          />

          <button
            type="submit"
            className="composer-send"
            disabled={!input.trim() || sending || isTranscribing}
          >
            <Send size={16} />
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
