import { LanguageCode } from '../types.js';

const SARVAM_LANG_MAP: Record<LanguageCode, string> = {
  kn: 'kn-IN',
  hi: 'hi-IN',
  en: 'en-IN',
};

const SARVAM_SPEAKER_MAP: Record<LanguageCode, string> = {
  kn: 'meera',
  hi: 'meera',
  en: 'meera',
};

export function isSarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim().length > 0);
}

const TTS_SHORT_LANG: Record<LanguageCode, string> = {
  kn: 'kn',
  hi: 'hi',
  en: 'en',
};

function chunkTextForTts(text: string, maxLen = 180): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return [clean];
  const parts: string[] = [];
  let remaining = clean;
  while (remaining.length > maxLen) {
    let idx = remaining.lastIndexOf('।', maxLen);
    if (idx < 40) idx = remaining.lastIndexOf('.', maxLen);
    if (idx < 40) idx = remaining.lastIndexOf(',', maxLen);
    if (idx < 40) idx = remaining.lastIndexOf(' ', maxLen);
    if (idx <= 0) idx = maxLen;
    parts.push(remaining.slice(0, idx + 1).trim());
    remaining = remaining.slice(idx + 1).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

async function synthesizeFallbackMp3(text: string, language: LanguageCode): Promise<string | null> {
  const tl = TTS_SHORT_LANG[language] || 'kn';
  const chunks = chunkTextForTts(text, 180);
  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${tl}&client=tw-ob&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      buffers.push(Buffer.from(arr));
    } catch {
      return null;
    }
  }
  return buffers.length > 0 ? Buffer.concat(buffers).toString('base64') : null;
}

export async function synthesizeSpeechSarvam(
  text: string,
  language: LanguageCode
): Promise<{
  audioBase64: string | null;
  mimeType?: string;
  provider: 'sarvam' | 'tts-fallback' | 'browser-fallback';
  languageCode: string;
}> {
  const languageCode = SARVAM_LANG_MAP[language] || 'kn-IN';

  if (!isSarvamConfigured()) {
    const mp3 = await synthesizeFallbackMp3(text, language);
    return {
      audioBase64: mp3,
      mimeType: mp3 ? 'audio/mpeg' : undefined,
      provider: mp3 ? 'tts-fallback' : 'browser-fallback',
      languageCode,
    };
  }

  try {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': process.env.SARVAM_API_KEY!,
      },
      body: JSON.stringify({
        inputs: [text.slice(0, 500)],
        target_language_code: languageCode,
        speaker: SARVAM_SPEAKER_MAP[language] || 'meera',
        pitch: 0,
        pace: 0.92,
        loudness: 1.2,
        speech_sample_rate: 16000,
        enable_preprocessing: true,
        model: 'bulbul:v1',
      }),
    });

    if (!res.ok) {
      const mp3 = await synthesizeFallbackMp3(text, language);
      return {
        audioBase64: mp3,
        mimeType: mp3 ? 'audio/mpeg' : undefined,
        provider: mp3 ? 'tts-fallback' : 'browser-fallback',
        languageCode,
      };
    }

    const data = (await res.json()) as { audios?: string[] };
    const audioBase64 = data.audios?.[0] ?? null;
    if (audioBase64) {
      return { audioBase64, mimeType: 'audio/wav', provider: 'sarvam', languageCode };
    }
    const mp3 = await synthesizeFallbackMp3(text, language);
    return {
      audioBase64: mp3,
      mimeType: mp3 ? 'audio/mpeg' : undefined,
      provider: mp3 ? 'tts-fallback' : 'browser-fallback',
      languageCode,
    };
  } catch {
    const mp3 = await synthesizeFallbackMp3(text, language);
    return {
      audioBase64: mp3,
      mimeType: mp3 ? 'audio/mpeg' : undefined,
      provider: mp3 ? 'tts-fallback' : 'browser-fallback',
      languageCode,
    };
  }
}

export async function transcribeSpeechSarvam(
  audioBase64: string,
  language: LanguageCode
): Promise<{ transcript: string | null; provider: 'sarvam' | 'unavailable'; error?: string }> {
  if (!isSarvamConfigured()) {
    return {
      transcript: null,
      provider: 'unavailable',
      error: 'SARVAM_API_KEY is not configured. Using browser Web Speech API or text input.',
    };
  }

  try {
    const buffer = Buffer.from(audioBase64, 'base64');
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: 'audio/wav' }), 'farmer-audio.wav');
    form.append('language_code', SARVAM_LANG_MAP[language] || 'kn-IN');
    form.append('model', 'saarika:v2');

    const res = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: {
        'api-subscription-key': process.env.SARVAM_API_KEY!,
      },
      body: form,
    });

    if (!res.ok) {
      return { transcript: null, provider: 'unavailable', error: `Sarvam STT HTTP ${res.status}` };
    }

    const data = (await res.json()) as { transcript?: string };
    return {
      transcript: data.transcript ?? null,
      provider: data.transcript ? 'sarvam' : 'unavailable',
    };
  } catch (err) {
    return {
      transcript: null,
      provider: 'unavailable',
      error: err instanceof Error ? err.message : 'Speech transcription failed',
    };
  }
}
