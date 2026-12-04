import {
  CapturedVoiceData,
  ConversationState,
  FarmingType,
  LanguageCode,
} from '../types.js';

export interface EngineTurnResult {
  nextState: ConversationState;
  language: LanguageCode;
  aiMessage: string;
  extractedFields: Partial<CapturedVoiceData>;
  missingFields: string[];
  confirmationStatus: 'PENDING' | 'AWAITING_CONFIRMATION' | 'CONFIRMED' | 'CORRECTION_REQUESTED';
  shouldCreateRegistration: boolean;
  shouldCompleteCall: boolean;
  aiProviderUsed: 'gemini' | 'openai' | 'deterministic-kannada-nlp';
}

const REQUIRED_FIELDS: (keyof CapturedVoiceData)[] = [
  'preferred_language',
  'full_name',
  'phone_number',
  'village',
  'district',
  'crop_name',
  'quantity',
  'expected_price',
  'availability_date',
];

const KANNADA_CROP_MAP: Record<string, { en: string; kn: string }> = {
  'ಟೊಮ್ಯಾಟೊ': { en: 'Tomato', kn: 'ಟೊಮ್ಯಾಟೊ' },
  'tomato': { en: 'Tomato', kn: 'ಟೊಮ್ಯಾಟೊ' },
  'ಈರುಳ್ಳಿ': { en: 'Onion', kn: 'ಈರುಳ್ಳಿ' },
  'onion': { en: 'Onion', kn: 'ಈರುಳ್ಳಿ' },
  'ಆಲೂಗಡ್ಡೆ': { en: 'Potato', kn: 'ಆಲೂಗಡ್ಡೆ' },
  'potato': { en: 'Potato', kn: 'ಆಲೂಗಡ್ಡೆ' },
  'ಮೆಣಸಿನಕಾಯಿ': { en: 'Green Chilli', kn: 'ಮೆಣಸಿನಕಾಯಿ' },
  'chilli': { en: 'Green Chilli', kn: 'ಮೆಣಸಿನಕಾಯಿ' },
  'ರಾಗಿ': { en: 'Ragi (Finger Millet)', kn: 'ರಾಗಿ' },
  'ragi': { en: 'Ragi (Finger Millet)', kn: 'ರಾಗಿ' },
  'ಭತ್ತ': { en: 'Paddy (Rice)', kn: 'ಭತ್ತ' },
  'paddy': { en: 'Paddy (Rice)', kn: 'ಭತ್ತ' },
  'rice': { en: 'Paddy (Rice)', kn: 'ಭತ್ತ' },
  'ಕಬ್ಬು': { en: 'Sugarcane', kn: 'ಕಬ್ಬು' },
  'sugarcane': { en: 'Sugarcane', kn: 'ಕಬ್ಬು' },
  'ಬಾಳೆಹಣ್ಣು': { en: 'Banana', kn: 'ಬಾಳೆಹಣ್ಣು' },
  'banana': { en: 'Banana', kn: 'ಬಾಳೆಹಣ್ಣು' },
  'ಮಾವಿನಹಣ್ಣು': { en: 'Mango', kn: 'ಮಾವಿನಹಣ್ಣು' },
  'mango': { en: 'Mango', kn: 'ಮಾವಿನಹಣ್ಣು' },
  'ತೆಂಗಿನಕಾಯಿ': { en: 'Coconut', kn: 'ತೆಂಗಿನಕಾಯಿ' },
  'coconut': { en: 'Coconut', kn: 'ತೆಂಗಿನಕಾಯಿ' },
  'ಮೆಕ್ಕೆಜೋಳ': { en: 'Maize', kn: 'ಮೆಕ್ಕೆಜೋಳ' },
  'maize': { en: 'Maize', kn: 'ಮೆಕ್ಕೆಜೋಳ' },
  'ಅಡಿಕೆ': { en: 'Arecanut', kn: 'ಅಡಿಕೆ' },
  'arecanut': { en: 'Arecanut', kn: 'ಅಡಿಕೆ' },
  'ತೊಗರಿ': { en: 'Tur Dal (Red Gram)', kn: 'ತೊಗರಿ' },
  'tur': { en: 'Tur Dal (Red Gram)', kn: 'ತೊಗರಿ' },
  'ಕಡಲೆ': { en: 'Bengal Gram (Chickpea)', kn: 'ಕಡಲೆ' },
  'ಹತ್ತಿ': { en: 'Cotton', kn: 'ಹತ್ತಿ' },
  'cotton': { en: 'Cotton', kn: 'ಹತ್ತಿ' },
  'ಬೆಳ್ಳುಳ್ಳಿ': { en: 'Garlic', kn: 'ಬೆಳ್ಳುಳ್ಳಿ' },
  'garlic': { en: 'Garlic', kn: 'ಬೆಳ್ಳುಳ್ಳಿ' },
  'ಶುಂಠಿ': { en: 'Ginger', kn: 'ಶುಂಠಿ' },
  'ginger': { en: 'Ginger', kn: 'ಶುಂಠಿ' },
  'ದ್ರಾಕ್ಷಿ': { en: 'Grapes', kn: 'ದ್ರಾಕ್ಷಿ' },
  'grapes': { en: 'Grapes', kn: 'ದ್ರಾಕ್ಷಿ' },
  'ದಾಳಿಂಬೆ': { en: 'Pomegranate', kn: 'ದಾಳಿಂಬೆ' },
  'pomegranate': { en: 'Pomegranate', kn: 'ದಾಳಿಂಬೆ' },
  'ಬದನೆಕಾಯಿ': { en: 'Brinjal', kn: 'ಬದನೆಕಾಯಿ' },
  'brinjal': { en: 'Brinjal', kn: 'ಬದನೆಕಾಯಿ' },
  'ಕ್ಯಾರೆಟ್': { en: 'Carrot', kn: 'ಕ್ಯಾರೆಟ್' },
  'carrot': { en: 'Carrot', kn: 'ಕ್ಯಾರೆಟ್' },
  'ಎಲೆಕೋಸು': { en: 'Cabbage', kn: 'ಎಲೆಕೋಸು' },
  'cabbage': { en: 'Cabbage', kn: 'ಎಲೆಕೋಸು' },
};

const KANNADA_DIGITS: Record<string, string> = {
  '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4',
  '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9',
};

const KANNADA_NUMBER_WORDS: Array<[string, string]> = [
  ['ಒಂದು ಸಾವಿರ', '1000'],
  ['ಸಾವಿರ', '1000'],
  ['ಐನೂರು', '500'],
  ['ನಾಲ್ಕು ನೂರು', '400'],
  ['ಮುನ್ನೂರು', '300'],
  ['ಇನ್ನೂರು', '200'],
  ['ನೂರು', '100'],
  ['ತೊಂಬತ್ತು', '90'],
  ['ಎಂಬತ್ತು', '80'],
  ['ಎಪ್ಪತ್ತು', '70'],
  ['ಅರವತ್ತು', '60'],
  ['ಐವತ್ತು', '50'],
  ['ನಲವತ್ತು', '40'],
  ['ಮೂವತ್ತು', '30'],
  ['ಇಪ್ಪತ್ತೈದು', '25'],
  ['ಇಪ್ಪತ್ತು', '20'],
  ['ಹದಿನೈದು', '15'],
  ['ಹತ್ತು', '10'],
  ['ಐದು', '5'],
  ['ನಾಲ್ಕು', '4'],
  ['ಮೂರು', '3'],
  ['ಎರಡು', '2'],
  ['ಒಂದು', '1'],
];

function normalizeNumerals(input: string): string {
  let out = input.replace(/[೦-೯]/g, (d) => KANNADA_DIGITS[d] || d);
  for (const [word, digits] of KANNADA_NUMBER_WORDS) {
    if (out.includes(word)) {
      out = out.replaceAll(word, digits);
    }
  }
  return out;
}

export function getGreetingMessage(language: LanguageCode = 'kn'): string {
  if (language === 'hi') {
    return 'नमस्कार! भाव साथी किसान सेवा में आपका स्वागत है। मैं आपका फार्म पंजीकरण करने और फसल बेचने में मदद करूँगा। आप किस भाषा में बात करना चाहेंगे? (कन्नड़, हिंदी, या अंग्रेज़ी)';
  }
  if (language === 'en') {
    return 'Namaskara! Welcome to our farmer service. I can help you register your farm and sell your crops. Which language would you like to speak? (Kannada, Hindi, or English)';
  }
  return 'ನಮಸ್ಕಾರ! ಭಾವ ಸಾಥಿ ರೈತ ಸೇವೆಗೆ ಸ್ವಾಗತ. ನಿಮ್ಮ ಜಮೀನನ್ನು ನೋಂದಾಯಿಸಲು ಮತ್ತು ಬೆಳೆ ಮಾರಾಟ ಮಾಡಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನೀವು ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಇಷ್ಟಪಡುತ್ತೀರಿ? (ಕನ್ನಡ / ಹಿಂದಿ / ಇಂಗ್ಲಿಷ್)';
}

export function computeMissingFields(data: CapturedVoiceData): string[] {
  return REQUIRED_FIELDS.filter((field) => {
    const val = data[field];
    return val === undefined || val === null || val === '';
  });
}

export function convertToStandardKg(
  quantity: number,
  unit: CapturedVoiceData['unit'] = 'kg'
): number {
  switch (unit) {
    case 'quintal':
      return quantity * 100;
    case 'ton':
      return quantity * 1000;
    case 'crate':
      return quantity * 25;
    case 'bag':
      return quantity * 50;
    case 'kg':
    default:
      return quantity;
  }
}

function detectLanguage(text: string): LanguageCode | null {
  const lower = text.toLowerCase().trim();
  if (
    lower.includes('kannada') ||
    lower.includes('ಕನ್ನಡ') ||
    lower.includes('kan') ||
    lower === 'kn'
  ) {
    return 'kn';
  }
  if (
    lower.includes('hindi') ||
    lower.includes('हिंदी') ||
    lower.includes('हिन्दी') ||
    lower.includes('ಹಿಂದಿ') ||
    lower === 'hi'
  ) {
    return 'hi';
  }
  if (
    lower.includes('english') ||
    lower.includes('ಇಂಗ್ಲಿಷ್') ||
    lower.includes('अंग्रेजी') ||
    lower === 'en'
  ) {
    return 'en';
  }
  return null;
}

function isAffirmative(text: string): boolean {
  const lower = text.toLowerCase().trim();
  const positives = [
    'yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'confirm', 'confirmed', 'sari', 'howdu',
    'ಹೌದು', 'ಸರಿ', 'ಖಚಿತ', 'ಒಪ್ಪಿಗೆ', 'ಸರಿಯಾಗಿದೆ',
    'हाँ', 'हां', 'सही', 'जी', 'ठीक',
  ];
  return positives.some((w) => lower === w || lower.includes(w));
}

function isNegative(text: string): boolean {
  const lower = text.toLowerCase().trim();
  const negatives = [
    'no', 'nope', 'wrong', 'change', 'edit', 'incorrect', 'illa', 'badalayisi',
    'ಇಲ್ಲ', 'ತಪ್ಪು', 'ಬದಲಾಯಿಸಿ', 'ಬದಲಿಸು',
    'नहीं', 'गलत', 'बदलना',
  ];
  return negatives.some((w) => lower === w || lower.includes(w));
}

function parseCrop(text: string): { crop_name: string; crop_name_kn?: string } | null {
  const clean = text.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  for (const [key, val] of Object.entries(KANNADA_CROP_MAP)) {
    if (lower.includes(key.toLowerCase())) {
      return { crop_name: val.en, crop_name_kn: val.kn };
    }
  }
  // Preserve original farmer response if not in dictionary
  return { crop_name: clean };
}

function parseQuantity(text: string): { quantity: number; unit: CapturedVoiceData['unit']; standard_quantity_kg: number } | null {
  const norm = normalizeNumerals(text).toLowerCase();
  const match = norm.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const quantity = parseFloat(match[1]);
  if (Number.isNaN(quantity) || quantity <= 0) return null;

  let unit: CapturedVoiceData['unit'] = 'kg';
  if (norm.includes('quintal') || norm.includes('ಕ್ವಿಂಟಲ್') || norm.includes('क्विंटल')) {
    unit = 'quintal';
  } else if (norm.includes('ton') || norm.includes('ಟನ್') || norm.includes('टन')) {
    unit = 'ton';
  } else if (norm.includes('crate') || norm.includes('ಕ್ರೇಟ್')) {
    unit = 'crate';
  } else if (norm.includes('bag') || norm.includes('ಚೀಲ') || norm.includes('बोरी')) {
    unit = 'bag';
  }

  return {
    quantity,
    unit,
    standard_quantity_kg: convertToStandardKg(quantity, unit),
  };
}

function parsePrice(text: string): number | null {
  const norm = normalizeNumerals(text).toLowerCase();
  const match = norm.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const price = parseFloat(match[1]);
  return !Number.isNaN(price) && price > 0 ? price : null;
}

function parsePhone(text: string): string | null {
  const norm = normalizeNumerals(text).replace(/[\s\-()]/g, '');
  const match = norm.match(/(?:\+?91)?([6-9]\d{9})/);
  if (match) return `+91 ${match[1].slice(0, 5)} ${match[1].slice(5)}`;
  const digits = norm.replace(/\D/g, '');
  if (digits.length >= 10) return `+91 ${digits.slice(-10, -5)} ${digits.slice(-5)}`;
  return null;
}

function parseFarmingType(text: string): FarmingType {
  const lower = text.toLowerCase();
  if (lower.includes('tenant') || lower.includes('ಗೇಣಿ') || lower.includes('ಬಾಡಿಗೆ') || lower.includes('किराये')) {
    return 'TENANT';
  }
  if (lower.includes('share') || lower.includes('ಪಾಲು') || lower.includes('बटाई')) {
    return 'SHARECROPPER';
  }
  if (lower.includes('fpo') || lower.includes('cooperative') || lower.includes('ಸಂಘ')) {
    return 'COOPERATIVE';
  }
  if (lower.includes('own') || lower.includes('ಸ್ವಂತ') || lower.includes('खुद')) {
    return 'OWNER';
  }
  return 'SMALLHOLDER';
}

function getNextQuestionPrompt(
  lang: LanguageCode,
  data: CapturedVoiceData
): { field: string; prompt: string; stage: ConversationState } {
  if (!data.full_name) {
    return {
      field: 'full_name',
      stage: 'FARMER_INFORMATION',
      prompt:
        lang === 'kn'
          ? 'ಧನ್ಯವಾದಗಳು! ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರನ್ನು ಹೇಳಿ.'
          : lang === 'hi'
          ? 'धन्यवाद! कृपया अपना पूरा नाम बताएं।'
          : 'Thank you! Please tell me your full name.',
    };
  }
  if (!data.phone_number) {
    return {
      field: 'phone_number',
      stage: 'PHONE_VERIFICATION',
      prompt:
        lang === 'kn'
          ? `${data.full_name} ಅವರೇ, ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ಹೇಳಿ.`
          : lang === 'hi'
          ? `${data.full_name} जी, कृपया अपना 10 अंकों का मोबाइल नंबर बताएं।`
          : `Thank you ${data.full_name}. Please tell me your 10-digit mobile phone number.`,
    };
  }
  if (!data.village) {
    return {
      field: 'village',
      stage: 'FARMER_INFORMATION',
      prompt:
        lang === 'kn'
          ? 'ನೀವು ಯಾವ ಗ್ರಾಮದವರು (ಊರು)?'
          : lang === 'hi'
          ? 'आप किस गाँव से हैं?'
          : 'Which village are you from?',
    };
  }
  if (!data.district) {
    return {
      field: 'district',
      stage: 'FARMER_INFORMATION',
      prompt:
        lang === 'kn'
          ? 'ನಿಮ್ಮ ಜಿಲ್ಲೆ ಯಾವುದು?'
          : lang === 'hi'
          ? 'आपका जिला कौन सा है?'
          : 'Which district is your farm in?',
    };
  }
  if (!data.crop_name) {
    return {
      field: 'crop_name',
      stage: 'CROP_INFORMATION',
      prompt:
        lang === 'kn'
          ? 'ನೀವು ಯಾವ ಬೆಳೆಯನ್ನು ಮಾರಾಟ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ? (ಉದಾಹರಣೆಗೆ: ಟೊಮ್ಯಾಟೊ, ಈರುಳ್ಳಿ, ರಾಗಿ)'
          : lang === 'hi'
          ? 'आप कौन सी फसल बेचना चाहते हैं? (जैसे: टमाटर, प्याज)'
          : 'Which crop do you want to sell?',
    };
  }
  if (!data.quantity) {
    return {
      field: 'quantity',
      stage: 'CROP_INFORMATION',
      prompt:
        lang === 'kn'
          ? `ನಿಮ್ಮ ಬಳಿ ಎಷ್ಟು ${data.crop_name_kn || data.crop_name} ಲಭ್ಯವಿದೆ? (ಉದಾಹರಣೆಗೆ: 500 ಕೆಜಿ ಅಥವಾ 5 ಕ್ವಿಂಟಲ್)`
          : lang === 'hi'
          ? `आपके पास कितना ${data.crop_name} उपलब्ध है? (जैसे: 500 किलो)`
          : `How much ${data.crop_name} is available? (e.g., 500 kilograms)`,
    };
  }
  if (!data.expected_price) {
    return {
      field: 'expected_price',
      stage: 'CROP_INFORMATION',
      prompt:
        lang === 'kn'
          ? 'ಪ್ರತಿ ಕೆಜಿಗೆ ನೀವು ಎಷ್ಟು ರೂಪಾಯಿ ಬೆಲೆ ನಿರೀಕ್ಷಿಸುತ್ತಿದ್ದೀರಿ?'
          : lang === 'hi'
          ? 'आप प्रति किलो कितने रुपये की कीमत की उम्मीद कर रहे हैं?'
          : 'What price are you expecting per kilogram (in rupees)?',
    };
  }
  if (!data.availability_date) {
    return {
      field: 'availability_date',
      stage: 'CROP_INFORMATION',
      prompt:
        lang === 'kn'
          ? 'ಈ ಬೆಳೆ ಯಾವಾಗ ಮಾರಾಟಕ್ಕೆ ಲಭ್ಯವಾಗುತ್ತದೆ? (ಉದಾಹರಣೆಗೆ: ಮುಂದಿನ ವಾರ, ನಾಳೆ)'
          : lang === 'hi'
          ? 'यह फसल कब उपलब्ध होगी? (जैसे: अगले हफ्ते, कल)'
          : 'When will the crop be available? (e.g., Next week, Tomorrow)',
    };
  }
  return {
    field: 'confirm',
    stage: 'ORDER_CONFIRMATION',
    prompt: buildReadbackSummary(lang, data),
  };
}

export function buildReadbackSummary(lang: LanguageCode, data: CapturedVoiceData): string {
  const cropDisplay = lang === 'kn' && data.crop_name_kn ? data.crop_name_kn : data.crop_name;
  if (lang === 'kn') {
    return `ದಯವಿಟ್ಟು ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ: ನಿಮ್ಮ ಹೆಸರು ${data.full_name}, ಫೋನ್ ${data.phone_number}, ಊರು ${data.village}, ಜಿಲ್ಲೆ ${data.district}. ನಿಮ್ಮ ಬಳಿ ${data.quantity} ${data.unit || 'kg'} ${cropDisplay} ಪ್ರತಿ ಕೆಜಿಗೆ ₹${data.expected_price} ದರದಲ್ಲಿ ${data.availability_date} ಲಭ್ಯವಿದೆ. ಈ ವಿವರಗಳು ಸರಿಯಾಗಿವೆಯೇ? (ಹೌದು / ಇಲ್ಲ)`;
  }
  if (lang === 'hi') {
    return `कृपया अपनी जानकारी की पुष्टि करें: आपका नाम ${data.full_name}, फ़ोन ${data.phone_number}, गाँव ${data.village}, जिला ${data.district}। आपके पास ${data.quantity} ${data.unit || 'kg'} ${cropDisplay} ₹${data.expected_price} प्रति किलो की दर से ${data.availability_date} उपलब्ध है। क्या यह जानकारी सही है? (हाँ / नहीं)`;
  }
  return `Let me confirm your information: Your name is ${data.full_name}, phone ${data.phone_number}, from ${data.village}, ${data.district} district. You have ${data.quantity} ${data.unit || 'kg'} of ${cropDisplay} at ₹${data.expected_price} per kg, available ${data.availability_date}. Is this correct? (Yes / No)`;
}

async function tryExternalLLMExtraction(
  farmerText: string,
  currentState: ConversationState,
  language: LanguageCode,
  captured: CapturedVoiceData
): Promise<{
  provider: 'gemini' | 'openai' | null;
  extracted?: Partial<CapturedVoiceData>;
}> {
  const preferred = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const prompt = `Extract structured agricultural registration fields from this farmer utterance.
Current state: ${currentState}
Language: ${language}
Already captured: ${JSON.stringify(captured)}
Farmer said: "${farmerText}"
Return ONLY valid JSON with any newly mentioned keys from: full_name, phone_number, village, district, crop_name, quantity (number), unit (kg|quintal|ton|crate|bag), expected_price (number), availability_date. Never invent missing values.`;

  if (preferred === 'gemini' && process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          return { provider: 'gemini', extracted: JSON.parse(raw) };
        }
      }
    } catch {
      // Fall through to deterministic parser
    }
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = json.choices?.[0]?.message?.content;
        if (raw) {
          return { provider: 'openai', extracted: JSON.parse(raw) };
        }
      }
    } catch {
      // Fall through to deterministic parser
    }
  }

  return { provider: null };
}

export async function processConversationTurn(
  farmerText: string,
  currentState: ConversationState,
  currentLanguage: LanguageCode,
  existingData: CapturedVoiceData
): Promise<EngineTurnResult> {
  const cleanText = farmerText.trim();
  const updatedData: CapturedVoiceData = {
    ...existingData,
    raw_responses: { ...(existingData.raw_responses || {}) },
  };
  let lang: LanguageCode = currentLanguage;
  const extractedFields: Partial<CapturedVoiceData> = {};
  let aiProviderUsed: EngineTurnResult['aiProviderUsed'] = 'deterministic-kannada-nlp';

  // Handle empty / silence
  if (!cleanText) {
    const promptObj =
      currentState === 'LANGUAGE_SELECTION'
        ? { prompt: getGreetingMessage(lang), stage: 'LANGUAGE_SELECTION' as ConversationState }
        : getNextQuestionPrompt(lang, updatedData);
    return {
      nextState: promptObj.stage,
      language: lang,
      aiMessage:
        lang === 'kn'
          ? `ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ${promptObj.prompt}`
          : lang === 'hi'
          ? `माफ़ कीजिए, आपकी आवाज़ साफ़ नहीं आई। ${promptObj.prompt}`
          : `Sorry, I didn't hear that clearly. ${promptObj.prompt}`,
      extractedFields: {},
      missingFields: computeMissingFields(updatedData),
      confirmationStatus: 'PENDING',
      shouldCreateRegistration: false,
      shouldCompleteCall: false,
      aiProviderUsed,
    };
  }

  // State 1: Language Selection
  if (currentState === 'LANGUAGE_SELECTION') {
    const detected = detectLanguage(cleanText);
    if (!detected) {
      return {
        nextState: 'LANGUAGE_SELECTION',
        language: lang,
        aiMessage:
          'ದಯವಿಟ್ಟು ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಆಯ್ಕೆ ಮಾಡಿ. Please say Kannada, Hindi, or English.',
        extractedFields: {},
        missingFields: computeMissingFields(updatedData),
        confirmationStatus: 'PENDING',
        shouldCreateRegistration: false,
        shouldCompleteCall: false,
        aiProviderUsed,
      };
    }
    lang = detected;
    updatedData.preferred_language = lang;
    extractedFields.preferred_language = lang;
    const nextQ = getNextQuestionPrompt(lang, updatedData);
    return {
      nextState: nextQ.stage,
      language: lang,
      aiMessage: nextQ.prompt,
      extractedFields,
      missingFields: computeMissingFields(updatedData),
      confirmationStatus: 'PENDING',
      shouldCreateRegistration: false,
      shouldCompleteCall: false,
      aiProviderUsed,
    };
  }

  // State: Order Confirmation (explicit confirmation required)
  if (currentState === 'ORDER_CONFIRMATION') {
    if (isAffirmative(cleanText)) {
      updatedData.consent_given = true;
      return {
        nextState: 'COMPLETED',
        language: lang,
        aiMessage:
          lang === 'kn'
            ? 'ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ರೈತ ನೋಂದಣಿ ಮತ್ತು ಬೆಳೆ ಪಟ್ಟಿ ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ. ನಮ್ಮ ತಂಡ ಪರಿಶೀಲಿಸಿದ ನಂತರ ಖರೀದಿದಾರರಿಗೆ ಕಾಣಿಸುತ್ತದೆ. ನಮಸ್ಕಾರ!'
            : lang === 'hi'
            ? 'धन्यवाद! आपका किसान पंजीकरण और फसल सूची सफलतापूर्वक सहेजी गई है। सत्यापन के बाद यह खरीदारों को दिखाई देगी। नमस्कार!'
            : 'Thank you! Your farmer registration and crop listing have been saved. Once verified by our team, buyers can view your produce. Namaskara!',
        extractedFields: { consent_given: true },
        missingFields: [],
        confirmationStatus: 'CONFIRMED',
        shouldCreateRegistration: true,
        shouldCompleteCall: true,
        aiProviderUsed,
      };
    }

    if (isNegative(cleanText)) {
      // Check if farmer specified what to change in the same sentence
      const lower = cleanText.toLowerCase();
      if (lower.includes('price') || lower.includes('ಬೆಲೆ') || lower.includes('कीमत')) {
        delete updatedData.expected_price;
      } else if (lower.includes('quantity') || lower.includes('ಪ್ರಮಾಣ') || lower.includes('मात्रा')) {
        delete updatedData.quantity;
      } else if (lower.includes('crop') || lower.includes('ಬೆಳೆ') || lower.includes('फसल')) {
        delete updatedData.crop_name;
      } else if (lower.includes('village') || lower.includes('ಊರು') || lower.includes('गाँव')) {
        delete updatedData.village;
      } else if (lower.includes('name') || lower.includes('ಹೆಸರು') || lower.includes('नाम')) {
        delete updatedData.full_name;
      } else {
        // Ask which field needs correction
        return {
          nextState: 'CROP_INFORMATION',
          language: lang,
          aiMessage:
            lang === 'kn'
              ? 'ಯಾವ ಮಾಹಿತಿಯನ್ನು ಬದಲಾಯಿಸಬೇಕು? (ಉದಾಹರಣೆಗೆ: ಹೆಸರು, ಊರು, ಬೆಳೆ, ಪ್ರಮಾಣ, ಬೆಲೆ, ಅಥವಾ ದಿನಾಂಕ)'
              : lang === 'hi'
              ? 'कौन सी जानकारी बदलनी है? (जैसे: नाम, गाँव, फसल, मात्रा, कीमत, या तारीख)'
              : 'Which detail would you like to correct? (Name, Village, Crop, Quantity, Price, or Availability)',
          extractedFields: {},
          missingFields: computeMissingFields(updatedData),
          confirmationStatus: 'CORRECTION_REQUESTED',
          shouldCreateRegistration: false,
          shouldCompleteCall: false,
          aiProviderUsed,
        };
      }
      const nextQ = getNextQuestionPrompt(lang, updatedData);
      return {
        nextState: nextQ.stage,
        language: lang,
        aiMessage: nextQ.prompt,
        extractedFields: {},
        missingFields: computeMissingFields(updatedData),
        confirmationStatus: 'CORRECTION_REQUESTED',
        shouldCreateRegistration: false,
        shouldCompleteCall: false,
        aiProviderUsed,
      };
    }
  }

  // Try external LLM extraction if configured
  const llm = await tryExternalLLMExtraction(cleanText, currentState, lang, updatedData);
  if (llm.provider && llm.extracted) {
    aiProviderUsed = llm.provider;
    Object.assign(updatedData, llm.extracted);
    Object.assign(extractedFields, llm.extracted);
    if (llm.extracted.quantity && !updatedData.standard_quantity_kg) {
      updatedData.standard_quantity_kg = convertToStandardKg(
        llm.extracted.quantity,
        llm.extracted.unit || 'kg'
      );
    }
  }

  // Deterministic field-by-field capture for the current missing field
  const nextExpected = getNextQuestionPrompt(lang, updatedData);
  if (!extractedFields[nextExpected.field as keyof CapturedVoiceData]) {
    switch (nextExpected.field) {
      case 'full_name': {
        if (cleanText.length >= 2) {
          updatedData.full_name = cleanText;
          extractedFields.full_name = cleanText;
        }
        break;
      }
      case 'phone_number': {
        const phone = parsePhone(cleanText);
        if (phone) {
          updatedData.phone_number = phone;
          extractedFields.phone_number = phone;
        } else {
          return {
            nextState: 'PHONE_VERIFICATION',
            language: lang,
            aiMessage:
              lang === 'kn'
                ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ಹೇಳಿ (ಉದಾಹರಣೆಗೆ: 9876543210).'
                : lang === 'hi'
                ? 'कृपया सही 10 अंकों का मोबाइल नंबर बताएं।'
                : 'Please provide a valid 10-digit mobile number (e.g., 9876543210).',
            extractedFields: {},
            missingFields: computeMissingFields(updatedData),
            confirmationStatus: 'PENDING',
            shouldCreateRegistration: false,
            shouldCompleteCall: false,
            aiProviderUsed,
          };
        }
        break;
      }
      case 'village': {
        updatedData.village = cleanText;
        extractedFields.village = cleanText;
        break;
      }
      case 'district': {
        updatedData.district = cleanText;
        extractedFields.district = cleanText;
        if (!updatedData.farming_type) {
          updatedData.farming_type = parseFarmingType(cleanText);
        }
        break;
      }
      case 'crop_name': {
        const crop = parseCrop(cleanText);
        if (crop) {
          updatedData.crop_name = crop.crop_name;
          updatedData.crop_name_kn = crop.crop_name_kn;
          extractedFields.crop_name = crop.crop_name;
          extractedFields.crop_name_kn = crop.crop_name_kn;
        }
        break;
      }
      case 'quantity': {
        const qty = parseQuantity(cleanText);
        if (qty) {
          updatedData.quantity = qty.quantity;
          updatedData.unit = qty.unit;
          updatedData.standard_quantity_kg = qty.standard_quantity_kg;
          extractedFields.quantity = qty.quantity;
          extractedFields.unit = qty.unit;
          extractedFields.standard_quantity_kg = qty.standard_quantity_kg;
        } else {
          return {
            nextState: 'CROP_INFORMATION',
            language: lang,
            aiMessage:
              lang === 'kn'
                ? 'ದಯವಿಟ್ಟು ಬೆಳೆಯ ಪ್ರಮಾಣವನ್ನು ಸಂಖ್ಯೆಯಲ್ಲಿ ಹೇಳಿ (ಉದಾಹರಣೆಗೆ: 500 ಕೆಜಿ).'
                : lang === 'hi'
                ? 'कृपया मात्रा संख्या में बताएं (जैसे: 500 किलो)।'
                : 'Please tell me the quantity as a number (for example, 500 kg).',
            extractedFields: {},
            missingFields: computeMissingFields(updatedData),
            confirmationStatus: 'PENDING',
            shouldCreateRegistration: false,
            shouldCompleteCall: false,
            aiProviderUsed,
          };
        }
        break;
      }
      case 'expected_price': {
        const price = parsePrice(cleanText);
        if (price) {
          updatedData.expected_price = price;
          extractedFields.expected_price = price;
        } else {
          return {
            nextState: 'CROP_INFORMATION',
            language: lang,
            aiMessage:
              lang === 'kn'
                ? 'ದಯವಿಟ್ಟು ಪ್ರತಿ ಕೆಜಿಗೆ ನಿರೀಕ್ಷಿತ ಬೆಲೆಯನ್ನು ರೂಪಾಯಿಗಳಲ್ಲಿ ಹೇಳಿ (ಉದಾಹರಣೆಗೆ: 20 ರೂಪಾಯಿ).'
                : lang === 'hi'
                ? 'कृपया प्रति किलो अपेक्षित कीमत रुपये में बताएं (जैसे: 20 रुपये)।'
                : 'Please tell me the expected price per kg in rupees (for example, 20 rupees).',
            extractedFields: {},
            missingFields: computeMissingFields(updatedData),
            confirmationStatus: 'PENDING',
            shouldCreateRegistration: false,
            shouldCompleteCall: false,
            aiProviderUsed,
          };
        }
        break;
      }
      case 'availability_date': {
        updatedData.availability_date = cleanText;
        updatedData.expected_harvest_date = cleanText;
        extractedFields.availability_date = cleanText;
        break;
      }
    }
  }

  updatedData.raw_responses![nextExpected.field] = cleanText;
  const followUp = getNextQuestionPrompt(lang, updatedData);
  const missingFields = computeMissingFields(updatedData);

  return {
    nextState: followUp.stage,
    language: lang,
    aiMessage: followUp.prompt,
    extractedFields,
    missingFields,
    confirmationStatus: followUp.stage === 'ORDER_CONFIRMATION' ? 'AWAITING_CONFIRMATION' : 'PENDING',
    shouldCreateRegistration: false,
    shouldCompleteCall: false,
    aiProviderUsed,
  };
}
