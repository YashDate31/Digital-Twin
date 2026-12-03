// Offline-Proof Multilingual Public Address (PA) Module
// Uses browser Web Speech API (window.speechSynthesis) + Web Audio API 2-tone chime.
// Zero external APIs; safely degrades if voices or audio hardware are unavailable.

export const PA_SCRIPTS = {
  REROUTE_GATE_3: {
    mr: 'कृपया लक्ष द्या. मुख्य गेटवर गर्दी जास्त आहे. प्रवाशांनी गेट क्रमांक ३, दक्षिण स्कायवॉकचा वापर करावा.',
    hi: 'कृपया ध्यान दें। मुख्य द्वार पर भीड़ अधिक है। यात्रियों से अनुरोध है कि गेट नंबर ३, दक्षिण स्काईवॉक का उपयोग करें।',
    en: 'Attention please. Heavy congestion at main exits. Please divert to Standby Gate 3 via the South Skywalk.',
  },
  CRITICAL_CRUSH: {
    mr: 'तातडीची सूचना! पुलावर धोकादायक गर्दी झाली आहे. कृपया पुढे ढकलू नका आणि शांततेने मोकळ्या गेटकडे जा.',
    hi: 'आपातकालीन सूचना! पुल पर खतरनाक भीड़ जमा हो गई है। कृपया धक्का-मुक्की न करें और खुले निकास द्वार की ओर बढ़ें।',
    en: 'Urgent safety alert. Critical crowd pressure detected. Please stop pushing and move calmly toward open exits.',
  },
  MEDIC_DISPATCH: {
    mr: 'वैद्यकीय पथक येत आहे. कृपया मधला मार्ग रिकामा करा आणि वैद्यकीय पथकाला पुढे जाण्यास वाट द्या.',
    hi: 'चिकित्सा दल पहुंच रहा है। कृपया मार्ग खाली करें और मेडिकल टीम को आगे जाने का रास्ता दें।',
    en: 'Medical extraction team en route. Please clear the highlighted corridor immediately to allow medic passage.',
  },
};

const COOLDOWN_MS = 10000;
const lastSpokenByType = new Map();
let cachedVoices = [];
let cycleIndex = 0;
const CYCLE_ORDER = ['mr', 'hi', 'en'];

function loadVoices() {
  try {
    if (typeof window === 'undefined' || !window.speechSynthesis) return [];
    cachedVoices = window.speechSynthesis.getVoices() || [];
    return cachedVoices;
  } catch {
    return [];
  }
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  loadVoices();
  if ('onvoiceschanged' in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
      loadVoices();
    };
  }
}

function pickVoiceForLang(langCode) {
  const voices = cachedVoices.length > 0 ? cachedVoices : loadVoices();
  if (!voices.length) return null;

  const lower = langCode.toLowerCase();
  if (lower === 'mr') {
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('mr')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('hi-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
      voices[0]
    );
  }
  if (lower === 'hi') {
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('hi-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
      voices[0]
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices[0]
  );
}

export function playAttentionChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.075, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(659.25, 0, 0.18); // E5
    playTone(880.0, 0.19, 0.26); // A5
    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // ignore close errors
      }
    }, 700);
  } catch {
    // AudioContext blocked or unavailable; silently ignore
  }
}

export function triggerPAAnnouncement({
  eventType,
  languageMode = 'ALL',
  muted = false,
  force = false,
  onSubtitle,
}) {
  const scripts = PA_SCRIPTS[eventType] || PA_SCRIPTS.REROUTE_GATE_3;
  const now = Date.now();

  if (!force) {
    const prev = lastSpokenByType.get(eventType) || 0;
    if (now - prev < COOLDOWN_MS) {
      return null;
    }
  }
  lastSpokenByType.set(eventType, now);

  let targetLang = languageMode;
  if (languageMode === 'ALL') {
    targetLang = CYCLE_ORDER[cycleIndex % CYCLE_ORDER.length];
    cycleIndex++;
  }

  const text = scripts[targetLang] || scripts.en;
  const payload = {
    eventType,
    lang: targetLang,
    text,
    timestamp: now,
  };

  if (onSubtitle) onSubtitle(payload);

  if (muted) return payload;

  playAttentionChime();

  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickVoiceForLang(targetLang);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = targetLang === 'mr' ? 'mr-IN' : targetLang === 'hi' ? 'hi-IN' : 'en-IN';
      }
      utter.rate = 0.96;
      utter.pitch = 1.0;

      // Slight delay so 2-tone chime finishes cleanly before speech
      setTimeout(() => {
        try {
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore speech synthesis errors
        }
      }, 360);
    }
  } catch {
    // Graceful fallback: subtitle ticker already displays message
  }

  return payload;
}

export function stopPA() {
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}
