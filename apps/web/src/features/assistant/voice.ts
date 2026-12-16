/**
 * Voice through the browser's own speech APIs (Web Speech API): spoken
 * question (SpeechRecognition, in Safari and Chrome under the `webkit` name)
 * and spoken answer (speechSynthesis). Nothing of it goes through our server.
 *
 * Note: in Chrome the recognition itself runs on Google's servers, in Safari
 * on Apple's (or on the device). The x-ray says so. Where it is missing or
 * refused, the screen offers text.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

/** The part of the Web Speech API recognition we use (not in every TypeScript DOM library). */
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function canListen(): boolean {
  return recognitionCtor() !== null;
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Text for speaking: without source numbers and links. */
export function speakable(text: string): string {
  return text
    .replace(/\[\d+\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speak(text: string): boolean {
  if (!canSpeak()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(speakable(text));
  utterance.lang = 'cs-CZ';
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('cs'));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Prohlížeč nedovolil mikrofon. Napiš otázku, nebo mikrofon povol v nastavení.',
  'service-not-allowed': 'Rozpoznávání řeči tady nejde. Napiš otázku.',
  'no-speech': 'Nic jsem neslyšel. Zkus to znovu, nebo napiš.',
  network: 'Rozpoznávání řeči potřebuje internet. Napiš otázku.',
  'audio-capture': 'Mikrofon nejde najít. Napiš otázku.',
};

/** Listening for one spoken question. */
export function useListening(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const callback = useRef(onText);
  useEffect(() => {
    callback.current = onText;
  }, [onText]);
  useEffect(() => () => recognition.current?.abort(), []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setProblem('Tenhle prohlížeč mluvený dotaz neumí. Napiš otázku.');
      return;
    }
    setProblem(null);
    const r = new Ctor();
    r.lang = 'cs-CZ';
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript?.trim();
      if (text) callback.current(text);
    };
    r.onerror = (event) => setProblem(ERRORS[event.error] ?? 'Hlas teď nejde. Napiš otázku.');
    r.onend = () => setListening(false);
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setProblem('Hlas teď nejde. Napiš otázku.');
    }
  }, []);

  const stop = useCallback(() => recognition.current?.stop(), []);
  return { listening, problem, start, stop, available: canListen() };
}
