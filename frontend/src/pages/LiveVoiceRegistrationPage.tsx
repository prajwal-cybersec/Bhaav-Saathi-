import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  UserCheck,
  Radio,
} from 'lucide-react';
import { apiFetch, subscribeRealtime } from '../lib/api';
import { CallSession, LanguageCode } from '../lib/types';
import { StatusBadge } from '../components/StatusBadge';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognition(): (new () => SpeechRecognitionInstance) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const LANG_CODES: Record<LanguageCode, string> = {
  kn: 'kn-IN',
  hi: 'hi-IN',
  en: 'en-IN',
};

const QUICK_REPLIES_BY_STATE: Record<string, Record<LanguageCode, string[]>> = {
  LANGUAGE_SELECTION: {
    kn: ['ಕನ್ನಡ', 'Kannada'],
    hi: ['हिंदी', 'Hindi'],
    en: ['English', 'Kannada'],
  },
  FARMER_INFORMATION: {
    kn: ['ರಮೇಶ್', 'Example Village', 'ಕೋಲಾರ'],
    hi: ['रमेश', 'Example Village', 'कोलार'],
    en: ['Ramesh', 'Example Village', 'Kolar'],
  },
  PHONE_VERIFICATION: {
    kn: ['9876543210'],
    hi: ['9876543210'],
    en: ['9876543210'],
  },
  CROP_INFORMATION: {
    kn: ['ಟೊಮ್ಯಾಟೊ', '500 ಕೆಜಿ', '20 ರೂಪಾಯಿ', 'ಮುಂದಿನ ವಾರ'],
    hi: ['टमाटर', '500 किलो', '20 रुपये', 'अगले हफ्ते'],
    en: ['Tomato', '500 kilograms', '20 rupees', 'Next week'],
  },
  ORDER_CONFIRMATION: {
    kn: ['ಹೌದು', 'ಇಲ್ಲ, ಬೆಲೆ ಬದಲಾಯಿಸಿ'],
    hi: ['हाँ', 'नहीं, कीमत बदलें'],
    en: ['Yes', 'No, change price'],
  },
};

export const LiveVoiceRegistrationPage: React.FC = () => {
  const [session, setSession] = useState<CallSession | null>(null);
  const [language, setLanguage] = useState<LanguageCode>('kn');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [aiProvider, setAiProvider] = useState<string>('deterministic-kannada-nlp');
  const [integrations, setIntegrations] = useState<{
    sarvamSpeech: boolean;
    exotelTelephony: boolean;
    gemini: boolean;
    openai: boolean;
  } | null>(null);

  const speechRecSupported = Boolean(getSpeechRecognition());
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiFetch<{ integrations: typeof integrations }>('/api/health')
      .then((res) => setIntegrations(res.integrations))
      .catch(() => {});
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages.length]);

  useEffect(() => {
    const unsub = subscribeRealtime((ev) => {
      if (ev.event === 'call_session_updated' && session) {
        const updated = ev.payload as CallSession;
        if (updated.id === session.id) {
          setSession(updated);
        }
      }
    });
    return unsub;
  }, [session]);

  async function speakText(text: string, lang: LanguageCode) {
    if (!voiceEnabled || !text) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    try {
      const tts = await apiFetch<{ audioBase64: string | null; mimeType?: string; provider: string }>('/api/speech/tts', {
        method: 'POST',
        body: JSON.stringify({ text, language: lang }),
      });
      if (tts.audioBase64) {
        const mime = tts.mimeType || 'audio/wav';
        const audio = new Audio(`data:${mime};base64,${tts.audioBase64}`);
        audioRef.current = audio;
        await audio.play();
        return;
      }
    } catch {
      // Fallback to browser SpeechSynthesis
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = LANG_CODES[lang] || 'kn-IN';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }
  }

  async function handleStartCall() {
    setError(null);
    setLoading(true);
    try {
      const created = await apiFetch<CallSession>('/api/calls/start', {
        method: 'POST',
        body: JSON.stringify({ language, mode: 'DEMO_SIMULATOR' }),
      });
      setSession(created);
      if (created.messages[0]) {
        void speakText(created.messages[0].message_text, created.language);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start demo call');
    } finally {
      setLoading(false);
    }
  }

  async function handleEndCall() {
    if (!session) return;
    setLoading(true);
    try {
      const ended = await apiFetch<CallSession>(`/api/calls/${session.id}/complete`, {
        method: 'POST',
      });
      setSession(ended);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end call');
    } finally {
      setLoading(false);
    }
  }

  async function sendTurn(text: string) {
    if (!session || session.call_status === 'COMPLETED' || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        session: CallSession;
        aiProviderUsed: string;
      }>(`/api/calls/${session.id}/turn`, {
        method: 'POST',
        body: JSON.stringify({ farmer_text: text }),
      });
      setSession(res.session);
      setAiProvider(res.aiProviderUsed);
      setInputText('');
      const lastAi = [...res.session.messages].reverse().find((m) => m.sender === 'AI');
      if (lastAi) {
        void speakText(lastAi.message_text, res.session.language);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process response');
    } finally {
      setLoading(false);
    }
  }

  function toggleMicrophone() {
    if (!speechRecSupported) return;
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const RecClass = getSpeechRecognition();
    if (!RecClass) return;
    const rec = new RecClass();
    rec.lang = LANG_CODES[session?.language || language] || 'kn-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setInputText(transcript);
        void sendTurn(transcript);
      }
    };
    rec.onerror = (event) => {
      setError(`Microphone error: ${event.error}. You can type your response below.`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };

    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  const captured = session?.captured_data || {};
  const quickSuggestions = session
    ? QUICK_REPLIES_BY_STATE[session.conversation_stage]?.[session.language] || []
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-violet-100 text-violet-800 border border-violet-200">
              <Radio className="w-3.5 h-3.5" />
              DEMO CALL SIMULATOR
            </span>
            {integrations && (
              <span className="text-xs text-stone-500">
                Telephony: {integrations.exotelTelephony ? 'Exotel Connected' : 'Simulated (No Exotel credentials)'} • Speech:{' '}
                {integrations.sarvamSpeech ? 'Sarvam AI' : speechRecSupported ? 'Browser Web Speech (kn-IN)' : 'Text Fallback'}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
            Live Voice Farmer Registration
          </h1>
          <p className="text-stone-600 text-sm sm:text-base">
            Simulates the farmer’s phone call in Kannada, Hindi, or English and populates the database in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            disabled={Boolean(session && session.call_status === 'IN_PROGRESS')}
            className="px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-medium text-stone-800"
            aria-label="Preferred Language"
          >
            <option value="kn">ಕನ್ನಡ (Kannada)</option>
            <option value="hi">हिंदी (Hindi)</option>
            <option value="en">English</option>
          </select>

          <button
            type="button"
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className="p-2.5 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
            title={voiceEnabled ? 'Mute AI Voice' : 'Unmute AI Voice'}
          >
            {voiceEnabled ? <Volume2 className="w-5 h-5 text-green-700" /> : <VolumeX className="w-5 h-5" />}
          </button>

          {!session || session.call_status === 'COMPLETED' ? (
            <button
              type="button"
              onClick={handleStartCall}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-green-700 text-white font-semibold hover:bg-green-800 transition-colors shadow-sm disabled:opacity-50"
            >
              <PhoneCall className="w-4 h-4" />
              Start Demo Call
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEndCall}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors shadow-sm disabled:opacity-50"
            >
              <PhoneOff className="w-4 h-4" />
              End Call
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Split View: Voice Assistant Conversation + Live Captured Data */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Conversation Window */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 shadow-sm flex flex-col h-[600px]">
          <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70 rounded-t-2xl">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  session?.call_status === 'IN_PROGRESS' ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'
                }`}
              />
              <span className="font-semibold text-stone-900 text-sm">
                {session ? `Call Session • ${session.language.toUpperCase()}` : 'Ready to Start Demo Call'}
              </span>
            </div>
            {session && <StatusBadge status={session.conversation_stage} />}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {!session && (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3 text-stone-500">
                <div className="w-14 h-14 rounded-2xl bg-green-50 text-green-700 flex items-center justify-center">
                  <PhoneCall className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-stone-800">
                  Click “Start Demo Call” to begin
                </h2>
                <p className="text-sm">
                  The AI assistant will greet the farmer in Kannada (or your selected language), ask one question at a time, and automatically fill the registration form on the right.
                </p>
              </div>
            )}

            {session?.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'FARMER' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm sm:text-base leading-relaxed ${
                    msg.sender === 'FARMER'
                      ? 'bg-green-700 text-white rounded-br-sm'
                      : 'bg-stone-100 text-stone-900 border border-stone-200 rounded-bl-sm'
                  }`}
                >
                  <p className="text-[11px] font-semibold opacity-75 mb-1">
                    {msg.sender === 'FARMER' ? 'Farmer (ರೈತ)' : 'Bhaav Saathi AI'}
                  </p>
                  <p>{msg.message_text}</p>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Replies + Input */}
          {session && session.call_status === 'IN_PROGRESS' && (
            <div className="p-4 border-t border-stone-200 bg-stone-50/70 rounded-b-2xl space-y-3">
              {quickSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-stone-500 mr-1">Quick farmer replies:</span>
                  {quickSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendTurn(s)}
                      disabled={loading}
                      className="px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-medium text-stone-700 hover:bg-green-50 hover:border-green-300 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendTurn(inputText);
                }}
                className="flex items-center gap-2"
              >
                {speechRecSupported ? (
                  <button
                    type="button"
                    onClick={toggleMicrophone}
                    className={`p-3 rounded-xl border transition-colors ${
                      listening
                        ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                        : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                    }`}
                    title={listening ? 'Stop listening' : 'Speak in Kannada / selected language'}
                  >
                    {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>
                ) : (
                  <span
                    className="px-2.5 py-2 rounded-xl bg-stone-200/70 text-stone-600 text-xs"
                    title="Web Speech API not supported in this browser"
                  >
                    Text mode
                  </span>
                )}

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    session.language === 'kn'
                      ? 'ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮೈಕ್ ಬಳಸಿ...'
                      : 'Type farmer response or use microphone...'
                  }
                  className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-green-600"
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2.5 rounded-xl bg-green-700 text-white font-semibold hover:bg-green-800 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </form>
            </div>
          )}

          {session?.call_status === 'COMPLETED' && (
            <div className="p-4 border-t border-emerald-200 bg-emerald-50 rounded-b-2xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-900 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                <span>
                  {session.farmer_id
                    ? 'Registration & crop listing saved to database!'
                    : 'Call ended.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {session.farmer_id && (
                  <Link
                    to={`/farmers/${session.farmer_id}`}
                    className="px-3.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                  >
                    View Farmer Profile
                  </Link>
                )}
                <Link
                  to="/admin"
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  Open Admin Verification
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Captured Information Panel */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-green-700" />
                <h2 className="font-bold text-stone-900">Live Captured Information</h2>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
                Source: VOICE_CALL
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <FieldBox label="Farmer Name" value={captured.full_name} />
              <FieldBox label="Phone Number" value={captured.phone_number} />
              <FieldBox label="Village" value={captured.village} />
              <FieldBox label="District" value={captured.district} />
              <FieldBox
                label="Crop Name"
                value={
                  captured.crop_name
                    ? captured.crop_name_kn
                      ? `${captured.crop_name} (${captured.crop_name_kn})`
                      : captured.crop_name
                    : undefined
                }
              />
              <FieldBox
                label="Quantity"
                value={
                  captured.quantity
                    ? `${captured.quantity} ${captured.unit || 'kg'} (${captured.standard_quantity_kg || captured.quantity} kg)`
                    : undefined
                }
              />
              <FieldBox
                label="Expected Price"
                value={captured.expected_price ? `₹${captured.expected_price} / kg` : undefined}
              />
              <FieldBox label="Availability" value={captured.availability_date} />
            </div>

            <div className="pt-2 border-t border-stone-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">Confirmation Status:</span>
                <StatusBadge status={session?.confirmation_status || 'PENDING'} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">AI Engine:</span>
                <span className="font-mono text-stone-700">{aiProvider}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">Audio Recording:</span>
                <span className="text-stone-700">Disabled by default (Privacy-first)</span>
              </div>
            </div>

            {session && session.missing_fields.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-amber-900 mb-1">
                  Remaining fields to collect ({session.missing_fields.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {session.missing_fields.map((f) => (
                    <span
                      key={f}
                      className="px-2 py-0.5 rounded bg-white border border-amber-200 text-[11px] font-medium text-amber-800"
                    >
                      {f.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {session?.farmer_id && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2 text-xs text-emerald-900">
                <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Farmer &amp; self-declared crop listing saved with status <strong>PENDING_APPROVAL</strong>.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const FieldBox: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
  <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-2.5">
    <p className="text-[11px] font-medium text-stone-500">{label}</p>
    <p className={`font-semibold mt-0.5 truncate ${value ? 'text-stone-900' : 'text-stone-400 italic'}`}>
      {value || 'Waiting...'}
    </p>
  </div>
);
