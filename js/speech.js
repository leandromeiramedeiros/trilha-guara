/* Camada de voz. Uma interface só:
   - se a tela tiver arquivo de áudio (campo "audio"), toca o arquivo;
   - senão usa a voz do aparelho (Web Speech) com a narração escrita ("fala");
   - sem narração, fala o texto normalizado da tela. */
import { S, save } from './store.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const canSpeak = !!synth && typeof SpeechSynthesisUtterance !== 'undefined';
let voices = [], token = 0, wake = null, audioEl = null, keepAlive = null;

function loadVoices() { if (canSpeak) voices = synth.getVoices() || []; }
if (canSpeak) { loadVoices(); synth.addEventListener && synth.addEventListener('voiceschanged', loadVoices); }
export function voicesReady(timeout = 1500) {
  return new Promise(res => {
    if (!canSpeak) return res([]);
    loadVoices(); if (voices.length) return res(voices);
    const t0 = Date.now();
    const iv = setInterval(() => { loadVoices(); if (voices.length || Date.now() - t0 > timeout) { clearInterval(iv); res(voices); } }, 100);
  });
}
export function ptVoices() { return voices.filter(v => /^pt([-_]BR)?$/i.test(v.lang) || /^pt[-_]/i.test(v.lang)).sort((a, b) => (/BR/i.test(b.lang) - /BR/i.test(a.lang)) || (b.localService - a.localService)); }
function pickVoice() {
  const pts = ptVoices();
  return pts.find(v => v.voiceURI === S.settings.voice) || pts[0] || null;
}

/* iOS só libera a síntese depois de uma fala iniciada por toque: destrava no primeiro toque da sessão */
if (canSpeak && typeof document !== 'undefined') {
  const unlockTts = () => { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'pt-BR'; synth.speak(u); } catch (e) { /* ignora */ } document.removeEventListener('pointerdown', unlockTts, true); };
  document.addEventListener('pointerdown', unlockTts, true);
}

/* ---- texto -> fala ---- */
const UNITS = [
  [/(\d)\s*m²/g, '$1 metros quadrados'], [/(\d)\s*m³/g, '$1 metros cúbicos'], [/(\d)\s*cm²/g, '$1 centímetros quadrados'], [/(\d)\s*cm³/g, '$1 centímetros cúbicos'],
  [/(\d)\s*km\/h\b/g, '$1 quilômetros por hora'], [/(\d)\s*m\/s\b/g, '$1 metros por segundo'], [/(\d)\s*L\/s\b/g, '$1 litros por segundo'], [/(\d)\s*kN\/m\b/g, '$1 quilonewtons por metro'],
  [/(\d)\s*kN·m\b/g, '$1 quilonewtons metro'], [/(\d)\s*MPa\b/g, '$1 megapascais'], [/(\d)\s*kPa\b/g, '$1 quilopascais'], [/(\d)\s*kN\b/g, '$1 quilonewtons'], [/(\d)\s*kgf\b/g, '$1 quilogramas-força'],
  [/(\d)\s*mm\b/g, '$1 milímetros'], [/(\d)\s*cm\b/g, '$1 centímetros'], [/(\d)\s*km\b/g, '$1 quilômetros'], [/(\d)\s*kg\b/g, '$1 quilos'], [/(\d)\s*mL\b/g, '$1 mililitros'],
  [/(\d)\s*m\b(?!\w)/g, '$1 metros'], [/(\d)\s*L\b/g, '$1 litros'], [/(\d)\s*h\b/g, '$1 horas'], [/(\d)\s*min\b/g, '$1 minutos'], [/(\d)\s*VA\b/g, '$1 volt-ampères'], [/(\d)\s*W\b/g, '$1 watts'], [/(\d)\s*V\b/g, '$1 volts'], [/(\d)\s*A\b(?!\w)/g, '$1 ampères'],
];
export function toSpeech(html) {
  if (!html) return '';
  let s = String(html)
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<span class="frac"><span>([\s\S]*?)<\/span><span>([\s\S]*?)<\/span><\/span>/gi, ' $1 sobre $2 ')
    .replace(/<sup>2<\/sup>/gi, ' ao quadrado').replace(/<sup>3<\/sup>/gi, ' ao cubo').replace(/<sup>([^<]+)<\/sup>/gi, ' elevado a $1').replace(/<sub>([^<]+)<\/sub>/gi, ' $1')
    .replace(/<\/(p|li|div|tr|h\d)>|<br\s*\/?>/gi, '. ').replace(/<\/(td|th)>/gi, ', ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, ' e ').replace(/&lt;/g, ' menor que ').replace(/&gt;/g, ' maior que ');
  for (const [re, to] of UNITS) s = s.replace(re, to);
  s = s.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(/R\$\s*([\d.,]+)/g, '$1 reais')
    .replace(/(\d)\s*%/g, '$1 por cento').replace(/²/g, ' ao quadrado').replace(/³/g, ' ao cubo').replace(/√/g, ' raiz de ')
    .replace(/×|·/g, ' vezes ').replace(/÷/g, ' dividido por ').replace(/≥/g, ' maior ou igual a ').replace(/≤/g, ' menor ou igual a ').replace(/≠/g, ' diferente de ').replace(/≈/g, ' aproximadamente ')
    .replace(/±/g, ' mais ou menos ').replace(/→|⇒/g, ', então ').replace(/°C/g, ' graus Celsius').replace(/°/g, ' graus').replace(/π/g, ' pi ').replace(/Δ/g, ' delta ').replace(/σ/g, ' sigma ').replace(/τ/g, ' tau ').replace(/γ/g, ' gama ').replace(/φ/g, ' fi ')
    .replace(/(\d)\s*\/\s*(\d)/g, '$1 sobre $2').replace(/\s=\s/g, ' é igual a ').replace(/\s\+\s/g, ' mais ').replace(/(\d)\s[−-]\s(\d)/g, '$1 menos $2')
    .replace(/\bNBR\b/g, 'N B R').replace(/\bNR-(\d+)/g, 'N R $1').replace(/\bSPDA\b/g, 'S P D A').replace(/\bBDI\b/g, 'B D I')
    .replace(/\s*\.\s*(\.\s*)+/g, '. ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
  return s;
}
function chunks(text) {
  const out = [];
  for (const sent of text.split(/(?<=[.!?;:])\s+/)) {
    let s = sent.trim(); if (!s) continue;
    while (s.length > 190) { let k = s.lastIndexOf(',', 190); if (k < 60) k = s.lastIndexOf(' ', 190); if (k < 1) k = 190; out.push(s.slice(0, k + 1)); s = s.slice(k + 1).trim(); }
    if (s) out.push(s);
  }
  return out;
}

/* ---- tela acesa enquanto fala ---- */
async function lock() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* sem suporte */ } }
function unlock() { try { wake && wake.release(); } catch (e) { /* ignora */ } wake = null; }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isSpeaking()) lock(); });

export function isSpeaking() { return (canSpeak && (synth.speaking || synth.pending)) || (audioEl && !audioEl.paused); }
export function stop() {
  token++;
  clearInterval(keepAlive); keepAlive = null;
  if (canSpeak) synth.cancel();
  if (audioEl) { audioEl.pause(); audioEl.src = ''; audioEl = null; }
  unlock();
}
export function pause() { if (audioEl) audioEl.pause(); else if (canSpeak) synth.pause(); }
export function resume() { if (audioEl) audioEl.play().catch(() => {}); else if (canSpeak) synth.resume(); }

/* Fala um texto (ou toca um arquivo). Resolve true ao terminar, false se foi interrompido.
   Precisa ser iniciado por um toque do usuário (regra dos navegadores móveis). */
export function say(text, opts = {}) {
  stop();
  const my = token;
  return new Promise(async res => {
    if (opts.audio) {
      audioEl = new Audio(opts.audio); audioEl.playbackRate = S.settings.rate || 1;
      audioEl.onended = () => { if (my === token) { unlock(); res(true); } };
      audioEl.onerror = () => { audioEl = null; if (my === token) sayTts(text, my, res); };
      lock(); audioEl.play().catch(() => { audioEl = null; if (my === token) sayTts(text, my, res); });
      return;
    }
    sayTts(text, my, res);
  });
}
async function sayTts(text, my, res) {
  if (!canSpeak || !text) return res(false);
  await voicesReady();
  if (my !== token) return res(false);
  const parts = chunks(text), v = pickVoice();
  if (!parts.length) return res(true);
  lock();
  let i = 0;
  // alguns Android pausam a síntese após ~15 s: um resume periódico evita o travamento
  clearInterval(keepAlive); keepAlive = setInterval(() => { if (synth.speaking && !synth.paused) synth.resume(); }, 9000);
  const next = () => {
    if (my !== token) return res(false);
    if (i >= parts.length) { clearInterval(keepAlive); keepAlive = null; unlock(); return res(true); }
    const u = new SpeechSynthesisUtterance(parts[i++]);
    u.lang = (v && v.lang) || 'pt-BR'; if (v) u.voice = v;
    u.rate = S.settings.rate || 1; u.pitch = 1;
    u.onend = next;
    u.onerror = e => { if (my !== token) return res(false); if (e.error === 'interrupted' || e.error === 'canceled') return res(false); next(); };
    synth.speak(u);
  };
  next();
}
export const wait = (ms) => { const my = token; return new Promise(r => setTimeout(() => r(my === token), ms)); };
export function currentToken() { return token; }
export function setRate(r) { S.settings.rate = r; save(); }
export function setVoice(uri) { S.settings.voice = uri; save(); }

/* narração de uma tela de lição */
export function telaSpeech(s) {
  if (s.fala) return s.fala;
  if (s.t === 'exemplo') return toSpeech(`${s.enunciado}. ${s.passos.map((p, i) => `Passo ${i + 1}. ${p}`).join('. ')}. Resposta: ${s.resposta}`);
  if (s.t === 'quiz') return toSpeech(`${s.pergunta}. ${s.alternativas.map((a, i) => `Opção ${i + 1}: ${a}`).join('. ')}. Pense. A resposta é: ${s.alternativas[s.correta]}. ${s.explicacao}`);
  return toSpeech(`${s.titulo || ''}. ${s.html || ''}`);
}
