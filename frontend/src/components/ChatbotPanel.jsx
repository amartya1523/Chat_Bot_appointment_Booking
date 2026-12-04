import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Brain,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  clearChatSession,
  fetchChatSession,
  requestSpeechAudio,
  sendChatMessage,
  transcribeAudioBlob,
} from '../api.js';

const STORAGE_KEY = 'asg_chat_session_id';

const QUICK_PROMPTS = [
  'Find nearest ASG Eye Hospital',
  'I want to book an appointment',
  'Check Dr. Rajesh Sharma availability',
  'What is the consultation fee?',
  'Tell me about LASIK & Cataract',
];

const TOOL_LABELS = {
  find_nearest_hospital: 'Hospital Lookup',
  check_doctor_availability: 'Doctor Roster',
  get_consultation_fees: 'Fee Check',
  get_service_faq: 'Service FAQ',
  send_facility_details_sms: 'SMS Sent',
  book_appointment: 'Booking Saved',
  transfer_to_agent: 'Agent Transfer',
  list_patient_appointments: 'Booking Lookup',
};

const WELCOME_MSG = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Namaste! Welcome to ASG Eye Hospital. I can help you locate our nearest branch, check doctor availability, answer questions on LASIK or Cataract, share consultation charges, or book an appointment. You can type or tap the microphone to speak.',
  tool_calls: null,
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
  const [memory, setMemory] = useState({});
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  // Voice Output (TTS)
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef(null);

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
        if (data.session?.memory_json) {
          setMemory(data.session.memory_json);
        }
      })
      .catch(() => {
        // Ignore initial load errors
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

  function stopSpeaking() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  async function speakText(text) {
    if (!text) return;
    stopSpeaking();
    setIsSpeaking(true);

    try {
      const result = await requestSpeechAudio(text);
      if (!result.fallback && result.audioUrl) {
        const audio = new Audio(result.audioUrl);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(result.audioUrl);
          setIsSpeaking(false);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(result.audioUrl);
          fallbackSpeakBrowser(text);
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser speech synthesis
    }

    fallbackSpeakBrowser(text);
  }

  function fallbackSpeakBrowser(text) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      return;
    }
    const clean = String(text).replace(/[*_#`]/g, '');
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-IN';
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  async function handleSend(textOverride) {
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
        tool_calls: data.toolEvents || null,
      };
      setMessages((prev) => [...prev, botMsg]);
      if (data.memory) {
        setMemory(data.memory);
      }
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
          content: `Sorry, I could not reach the server: ${err.message}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function startListening() {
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
          // Fallback to MediaRecorder + Groq Whisper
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
        setVoiceStatus('Transcribing speech...');
        try {
          const { text } = await transcribeAudioBlob(blob);
          setVoiceStatus('');
          if (text && text.trim()) {
            handleSend(text.trim());
          }
        } catch (err) {
          setVoiceStatus(`STT error: ${err.message}`);
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      setVoiceStatus('Recording... tap mic again to send');
    } catch {
      setVoiceStatus('Microphone access unavailable in this browser.');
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
    stopSpeaking();
    try {
      await clearChatSession(sessionId);
    } catch {
      // ignore
    }
    const nextId = createSessionId();
    localStorage.setItem(STORAGE_KEY, nextId);
    setSessionId(nextId);
    setMemory({});
    setMessages([WELCOME_MSG]);
  }

  const memoryChips = [
    memory.patient_name && `Patient: ${memory.patient_name}`,
    memory.hospital_name && memory.hospital_name.replace('ASG Eye Hospital - ', 'Branch: '),
    memory.doctor_name && memory.doctor_name,
    memory.phone && `Mob: ${memory.phone}`,
  ].filter(Boolean);

  return (
    <aside className="panel chat-panel">
      <div className="chat-header">
        <div className="chat-brand">
          <div className="bot-avatar">
            <Bot size={20} />
          </div>
          <div>
            <h2>ASG AI Voice Assistant</h2>
            <div className="chat-status-line">
              <span className="status-dot" />
              <span>Groq LLM • ElevenLabs TTS • Memory Active</span>
            </div>
          </div>
        </div>

        <div className="chat-header-actions">
          <button
            type="button"
            className={`icon-btn ${voiceEnabled ? 'active-voice' : ''}`}
            onClick={() => {
              if (voiceEnabled) stopSpeaking();
              setVoiceEnabled((v) => !v);
            }}
            title={voiceEnabled ? 'Mute voice replies' : 'Enable voice replies'}
          >
            {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleResetChat}
            title="Start new conversation"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      {/* Persistent Memory Ribbon */}
      {memoryChips.length > 0 && (
        <div className="memory-bar">
          <Brain size={13} className="memory-icon" />
          <span className="memory-label">Memory:</span>
          <div className="memory-chips">
            {memoryChips.map((chip) => (
              <span key={chip} className="memory-chip">
                {chip}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Messages Feed */}
      <div className="chat-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`msg-row msg-${msg.role}`}>
            <div className="msg-bubble">
              {msg.tool_calls && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0 && (
                <div className="tool-badges">
                  {msg.tool_calls.map((tc, idx) => (
                    <span key={`${tc.tool}-${idx}`} className="tool-badge">
                      <Wrench size={11} />
                      <span>{TOOL_LABELS[tc.tool] || tc.tool}</span>
                    </span>
                  ))}
                </div>
              )}

              <p className="msg-text">{msg.content}</p>

              {msg.role === 'assistant' && (
                <button
                  type="button"
                  className="replay-audio-btn"
                  onClick={() => speakText(msg.content)}
                  title="Listen to this message"
                >
                  <Volume2 size={12} />
                  <span>Listen</span>
                </button>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="msg-row msg-assistant">
            <div className="msg-bubble typing-bubble">
              <Sparkles size={14} className="spin-slow" />
              <span>Checking ASG hospital desk...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      <div className="quick-prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="quick-chip"
            onClick={() => handleSend(prompt)}
            disabled={sending}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Voice Status Banner */}
      {(voiceStatus || isSpeaking) && (
        <div className="voice-banner">
          <span>
            {voiceStatus || (isSpeaking ? 'Speaking response via voice...' : '')}
          </span>
          {isSpeaking && (
            <button type="button" className="btn-link" onClick={stopSpeaking}>
              Stop audio
            </button>
          )}
        </div>
      )}

      {/* Input & Microphone Bar */}
      <form
        className="chat-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
      >
        <button
          type="button"
          className={`mic-btn ${isListening ? 'listening' : ''}`}
          onClick={startListening}
          disabled={sending || isTranscribing}
          title={isListening ? 'Stop listening' : 'Speak (Speech-to-Text)'}
        >
          {isListening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>

        <input
          type="text"
          placeholder={isListening ? 'Listening...' : 'Type or tap mic to speak...'}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending || isTranscribing}
        />

        <button
          type="submit"
          className="send-btn"
          disabled={!input.trim() || sending || isTranscribing}
          title="Send message"
        >
          <Send size={17} />
        </button>
      </form>
    </aside>
  );
}
