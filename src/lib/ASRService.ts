/**
 * NyayaASR Service — Real-Time Speech Recognition
 * Uses browser Web Speech API for continuous microphone transcription.
 * No cloud dependency. Fully offline.
 */

// Self-contained interface for the SpeechRecognition constructor.
// We cannot rely on `SpeechRecognition` or `window.SpeechRecognition` being
// recognized as globals in this Next.js configuration (TypeScript resolves
// dom lib types contextually, not always as module-level globals in .ts files).
// This minimal structural interface covers everything we need at call sites.
interface SpeechRecognitionConstructor {
    new(): {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        maxAlternatives: number;
        start(): void;
        stop(): void;
        onstart: (() => void) | null;
        onresult: ((event: Event) => void) | null;
        onerror: ((event: Event) => void) | null;
        onend: (() => void) | null;
    };
}

export type SpeakerRole = 'JUDGE' | 'ADVOCATE' | 'WITNESS' | 'CLERK' | 'UNKNOWN';

export interface TranscriptEntry {
    id: string;
    speaker: string;
    speakerRole: SpeakerRole;
    text: string;
    language: 'en' | 'hi' | 'mixed' | string;
    tokenCount: number;
    timestamp: string;
    isFinal: boolean;
    interimText?: string;
}

// Estimate token count (approx 1 token per 4 chars for English)
export function estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
}

// Detect script/language from text
export function detectLanguage(text: string): 'en' | 'hi' | 'mixed' {
    const devanagariPattern = /[\u0900-\u097F]/;
    const latinPattern = /[a-zA-Z]/;
    const hasDevanagari = devanagariPattern.test(text);
    const hasLatin = latinPattern.test(text);
    if (hasDevanagari && hasLatin) return 'mixed';
    if (hasDevanagari) return 'hi';
    return 'en';
}

// Generate a unique session-scoped entry ID
export function generateEntryId(): string {
    return `utt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// Check if Web Speech API is available in the current browser
export function isSpeechRecognitionSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

// Get the SpeechRecognition constructor in a cross-browser safe way
export function getSpeechRecognitionClass(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') return null;
    return (window as Window & typeof globalThis & {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
    }).SpeechRecognition ||
        (window as Window & typeof globalThis & {
            webkitSpeechRecognition?: SpeechRecognitionConstructor;
        }).webkitSpeechRecognition || null;
}
