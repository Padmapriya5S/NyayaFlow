'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
    Mic, MicOff, Square, Play, AlertTriangle, Cpu, Zap,
    Activity, Brain, Loader, CheckCircle, WifiOff, Settings, Plus,
} from 'lucide-react';
import { detectLanguage, estimateTokens, generateEntryId, isSpeechRecognitionSupported, getSpeechRecognitionClass } from '@/lib/ASRService';

// ─── Types ────────────────────────────────────────────────────────────────────

type RecStatus = 'idle' | 'requesting' | 'listening' | 'stopped' | 'error';
type AIStatus = 'idle' | 'processing' | 'done' | 'offline';
type SpeakerRole = 'JUDGE' | 'ADVOCATE' | 'WITNESS' | 'CLERK' | 'UNKNOWN';

interface TranscriptEntry {
    id: string;
    speaker: string;
    speakerRole: SpeakerRole;
    text: string;
    language: string;
    tokenCount: number;
    timestamp: string;
    saved: boolean;
}

interface AIAnalysis {
    summary?: string;
    legalIssues?: string[];
    contradictions?: string[];
    procedural?: string;
    confidence?: number;
    recommendation?: string;
    model?: string;
    inferenceMs?: number;
    raw?: string;
    error?: string;
}

interface SessionInfo {
    id: string;
    caseNumber: string;
    judgeName: string;
    courtRoom: string;
    district: string;
}

interface OllamaStatus {
    status: 'online' | 'offline' | 'checking';
    activeModel: string | null;
    hint?: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const ROLE_COLORS: Record<string, string> = {
    JUDGE: '#90b8e8',
    ADVOCATE: '#a8d5a2',
    WITNESS: '#e8c67a',
    CLERK: '#b0b8c8',
    UNKNOWN: '#9ca3af',
};

const STATUS_CONFIG = {
    idle: { label: 'Stopped', color: '#9ca3af', dot: '#6b7280' },
    requesting: { label: 'Requesting mic…', color: '#fbbf24', dot: '#fbbf24' },
    listening: { label: 'Listening', color: '#4ade80', dot: '#4ade80' },
    stopped: { label: 'Stopped', color: '#9ca3af', dot: '#6b7280' },
    error: { label: 'Error', color: '#f87171', dot: '#f87171' },
};

// ─── Speaker Role Selector ─────────────────────────────────────────────────────

function RoleSelector({ value, onChange }: { value: SpeakerRole; onChange: (r: SpeakerRole) => void }) {
    const roles: SpeakerRole[] = ['JUDGE', 'ADVOCATE', 'WITNESS', 'CLERK', 'UNKNOWN'];
    return (
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <Settings size={11} color="var(--slate-500)" />
            <span style={{ fontSize: '10px', color: 'var(--slate-500)', marginRight: '2px' }}>Speaker:</span>
            {roles.map((role) => (
                <button
                    key={role}
                    onClick={() => onChange(role)}
                    style={{
                        padding: '2px 7px',
                        borderRadius: '3px',
                        border: `1px solid ${value === role ? ROLE_COLORS[role] : 'var(--navy-600)'}`,
                        background: value === role ? `${ROLE_COLORS[role]}22` : 'transparent',
                        color: value === role ? ROLE_COLORS[role] : 'var(--slate-500)',
                        fontSize: '10px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        letterSpacing: '0.05em',
                    }}
                >
                    {role === 'UNKNOWN' ? 'AUTO' : role}
                </button>
            ))}
        </div>
    );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function SessionPage() {
    // Session
    const [session, setSession] = useState<SessionInfo | null>(null);

    // Microphone & recognition
    const [recStatus, setRecStatus] = useState<RecStatus>('idle');
    const [currentRole, setCurrentRole] = useState<SpeakerRole>('UNKNOWN');
    const [interimText, setInterimText] = useState('');
    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Transcript state
    const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
    const transcriptEndRef = useRef<HTMLDivElement>(null);

    // AI analysis
    const [aiStatus, setAiStatus] = useState<AIStatus>('idle');
    const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
    const [alertCount, setAlertCount] = useState(0);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Ollama status
    const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus>({ status: 'checking', activeModel: null });

    // Metrics (real)
    const [metrics, setMetrics] = useState<{ npuUtilization: number; cpuUsage: number; memoryUsage: number; inferenceLatency: number; modelVersion: string; thermalStatus: string; uptime: number } | null>(null);

    // ── Init session ────────────────────────────────────────────────────────────
    useEffect(() => {
        const stored = localStorage.getItem('nyaya_active_session');
        if (stored) {
            try {
                const sess = JSON.parse(stored);
                setSession(sess);
                fetch(`/api/transcript?sessionId=${sess.id}`)
                    .then((r) => r.json())
                    .then((data) => {
                        if (data.transcripts) {
                            setTranscripts(
                                data.transcripts.map((t: TranscriptEntry & { createdAt?: string }) => ({
                                    ...t,
                                    saved: true,
                                    timestamp: new Date(t.timestamp || t.createdAt || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
                                }))
                            );
                        }
                    });
            } catch { /* ignore */ }
        } else {
            fetch('/api/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    caseNumber: 'CS/2026/0001',
                    judgeName: 'Hon. Justice R.K. Sharma',
                    courtRoom: 'Courtroom No. 3',
                    district: 'Patiala House Courts, New Delhi',
                }),
            }).then(r => r.json()).then(data => {
                if (data.session) {
                    setSession(data.session);
                    localStorage.setItem('nyaya_active_session', JSON.stringify(data.session));
                }
            });
        }
    }, []);

    // ── Auto-scroll ─────────────────────────────────────────────────────────────
    useEffect(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcripts, interimText]);

    // ── Metrics polling ─────────────────────────────────────────────────────────
    useEffect(() => {
        const fetchMetrics = async () => {
            try {
                const res = await fetch('/api/metrics?type=live');
                const data = await res.json();
                if (data.metrics) setMetrics(data.metrics);
            } catch { /* ignore */ }
        };
        fetchMetrics();
        const interval = setInterval(fetchMetrics, 3000);
        return () => clearInterval(interval);
    }, []);

    // ── Ollama status check ─────────────────────────────────────────────────────
    useEffect(() => {
        const check = async () => {
            try {
                const res = await fetch('/api/llm');
                const data = await res.json();
                setOllamaStatus({ status: data.status, activeModel: data.activeModel, hint: data.hint });
            } catch {
                setOllamaStatus({ status: 'offline', activeModel: null });
            }
        };
        check();
        const interval = setInterval(check, 15000);
        return () => clearInterval(interval);
    }, []);

    // ── Save transcript to DB ───────────────────────────────────────────────────
    const saveTranscript = useCallback(async (entry: TranscriptEntry) => {
        if (!session) return;
        try {
            await fetch('/api/transcript', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: session.id,
                    speaker: entry.speakerRole === 'UNKNOWN' ? 'Participant' : `${entry.speakerRole.charAt(0)}${entry.speakerRole.slice(1).toLowerCase()}`,
                    speakerRole: entry.speakerRole,
                    text: entry.text,
                    language: entry.language,
                    tokenCount: entry.tokenCount,
                }),
            });
        } catch { /* ignore - already in local state */ }
    }, [session]);

    // ── AI analysis via Ollama ──────────────────────────────────────────────────
    const runAnalysis = useCallback(async (recentText: string) => {
        if (ollamaStatus.status !== 'online' || !recentText.trim() || recentText.length < 30 || !session) return;
        setAiStatus('processing');
        try {
            const res = await fetch('/api/llm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transcript: recentText, mode: 'analysis', sessionId: session.id }),
            });
            const data = await res.json();
            if (data.parsed) {
                setAnalysis({ ...data.parsed, model: data.model, inferenceMs: data.inferenceMs });
                // Count as alert if contradictions detected
                if (data.parsed.contradictions?.some((c: string) => c !== 'None detected' && c !== 'None')) {
                    setAlertCount(c => c + 1);
                }
            } else if (data.response) {
                setAnalysis({ raw: data.response, model: data.model, inferenceMs: data.inferenceMs });
            } else if (data.error) {
                setAnalysis({ error: data.error });
            }
            setAiStatus('done');
        } catch {
            setAiStatus('offline');
        }
    }, [ollamaStatus.status, session]);

    // Debounced trigger after transcript updates
    useEffect(() => {
        if (transcripts.length === 0) return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            // Send last 5 utterances as context
            const recent = transcripts.slice(-5).map(t => `[${t.speakerRole}]: ${t.text}`).join('\n');
            runAnalysis(recent);
        }, 2000);
        return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    }, [transcripts, runAnalysis]);

    // ── Web Speech Recognition ──────────────────────────────────────────────────
    const buildRecognition = useCallback(() => {
        const SpeechRecognitionClass = getSpeechRecognitionClass();
        if (!SpeechRecognitionClass) return null;

        const recognition = new SpeechRecognitionClass();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN'; // Indian English — also recognizes Hindi
        recognition.maxAlternatives = 1;

        recognition.onstart = () => setRecStatus('listening');

        recognition.onend = () => {
            // Auto-restart if we're still supposed to be listening
            if (recStatus === 'listening') {
                restartTimerRef.current = setTimeout(() => {
                    try { recognition.start(); } catch { /* already started */ }
                }, 300);
            }
        };

        recognition.onerror = (e: any) => {
            if (e.error === 'aborted' || e.error === 'no-speech') return; // non-fatal
            if (e.error === 'not-allowed') {
                setRecStatus('error');
            }
        };

        recognition.onresult = (e: any) => {
            let interim = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
                const result = e.results[i];
                const text = result[0].transcript.trim();
                if (result.isFinal && text.length > 2) {
                    // Finalized utterance — add to transcript
                    const lang = detectLanguage(text);
                    const entry: TranscriptEntry = {
                        id: generateEntryId(),
                        speaker: currentRole === 'UNKNOWN' ? 'Participant' : currentRole.charAt(0) + currentRole.slice(1).toLowerCase(),
                        speakerRole: currentRole,
                        text,
                        language: lang,
                        tokenCount: estimateTokens(text),
                        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
                        saved: false,
                    };
                    setTranscripts(prev => {
                        const next = [...prev, { ...entry, saved: true }];
                        return next;
                    });
                    saveTranscript(entry);
                    setInterimText('');
                } else {
                    interim += text + ' ';
                }
            }
            setInterimText(interim.trim());
        };

        return recognition;
    }, [currentRole, recStatus, saveTranscript]);

    const startListening = useCallback(async () => {
        if (!isSpeechRecognitionSupported()) {
            alert('Web Speech API is not supported in this browser. Please use Chrome or Edge.');
            return;
        }
        setRecStatus('requesting');
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            setRecStatus('error');
            return;
        }

        const recognition = buildRecognition();
        if (!recognition) { setRecStatus('error'); return; }
        recognitionRef.current = recognition;

        try {
            recognition.start();
            setRecStatus('listening');
        } catch {
            setRecStatus('error');
        }
    }, [buildRecognition]);

    const stopListening = useCallback(() => {
        setRecStatus('stopped');
        setInterimText('');
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch { /* ignore */ }
            recognitionRef.current = null;
        }
    }, []);

    const startNewSession = useCallback(async () => {
        if (!confirm('Start a new session? Current session will remain saved in history.')) return;
        if (recStatus === 'listening' || recStatus === 'requesting') {
            stopListening();
        }
        setTranscripts([]);
        setAnalysis(null);
        setAlertCount(0);
        setInterimText('');
        setSession(null);
        localStorage.removeItem('nyaya_active_session');

        try {
            const res = await fetch('/api/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    caseNumber: `CS/2026/${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`,
                    judgeName: 'Hon. Justice R.K. Sharma',
                    courtRoom: 'Courtroom No. 3',
                    district: 'Patiala House Courts, New Delhi',
                }),
            });
            const data = await res.json();
            if (data.session) {
                setSession(data.session);
                localStorage.setItem('nyaya_active_session', JSON.stringify(data.session));
            }
        } catch { /* ignore */ }
    }, [recStatus, stopListening]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (recognitionRef.current) try { recognitionRef.current.stop(); } catch { /* ignore */ }
            if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, []);

    // ── Status derived values ───────────────────────────────────────────────────
    const isListening = recStatus === 'listening';
    const statusCfg = STATUS_CONFIG[recStatus];
    const totalTokens = transcripts.reduce((sum, t) => sum + t.tokenCount, 0);

    const getMetricColor = (v: number) => v > 80 ? '#f87171' : v > 60 ? '#fbbf24' : '#4ade80';

    function formatUptime(s: number) {
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }

    // ── Render ──────────────────────────────────────────────────────────────────
    return (
        <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>

            {/* ── LEFT: Transcript Panel ─────────────────────────────────────── */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--navy-700)', minWidth: 0 }}>

                {/* Header */}
                <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--navy-700)', background: 'var(--navy-900)', flexShrink: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <h1 style={{ fontSize: '14px', fontWeight: 700, color: '#fff' }}>
                                {session?.caseNumber || 'Loading…'}
                            </h1>
                            {/* Status indicator */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '3px 8px', borderRadius: '4px', background: `${statusCfg.color}18`, border: `1px solid ${statusCfg.color}40` }}>
                                <div style={{
                                    width: '6px', height: '6px', borderRadius: '50%',
                                    background: statusCfg.dot,
                                    boxShadow: isListening ? `0 0 6px ${statusCfg.dot}` : 'none',
                                    animation: isListening ? 'pulse-dot 1.2s ease-in-out infinite' : 'none',
                                }} />
                                <span style={{ fontSize: '10px', fontWeight: 700, color: statusCfg.color, letterSpacing: '0.06em' }}>
                                    {isListening ? '🎙 LISTENING' : recStatus === 'requesting' ? '⏳ REQUESTING MIC' : recStatus === 'error' ? '⚠ MIC ERROR' : '⬛ STOPPED'}
                                </span>
                            </div>
                            {alertCount > 0 && (
                                <span className="badge badge-contradiction">
                                    <AlertTriangle size={9} />
                                    {alertCount} ALERT{alertCount > 1 ? 'S' : ''}
                                </span>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span style={{ fontSize: '11px', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>
                                {transcripts.length} utterances
                            </span>
                            <button
                                onClick={startNewSession}
                                style={{
                                    padding: '5px 12px',
                                    background: 'var(--navy-800)',
                                    border: '1px solid var(--navy-600)',
                                    borderRadius: '5px',
                                    color: 'var(--slate-300)',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                <Plus size={12} />
                                New Case
                            </button>
                            {!isListening ? (
                                <button className="btn-primary" onClick={startListening} disabled={!session || recStatus === 'requesting'}>
                                    {recStatus === 'requesting' ? <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={13} />}
                                    {recStatus === 'requesting' ? 'Requesting…' : 'Record'}
                                </button>
                            ) : (
                                <button className="btn-danger" onClick={stopListening}>
                                    <Square size={13} />
                                    Stop
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Speaker role selector */}
                    <RoleSelector value={currentRole} onChange={setCurrentRole} />
                </div>

                {/* Error / not-supported banner */}
                {recStatus === 'error' && (
                    <div style={{ margin: '8px 14px 0', padding: '10px 14px', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '5px', fontSize: '12px', color: '#f87171' }}>
                        ⚠ Microphone access denied or unavailable. Please allow microphone access and reload.
                    </div>
                )}
                {!isSpeechRecognitionSupported() && typeof window !== 'undefined' && (
                    <div style={{ margin: '8px 14px 0', padding: '10px 14px', background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '5px', fontSize: '12px', color: '#fbbf24' }}>
                        ⚠ Web Speech API not supported in this browser. Please use Chrome or Edge for real microphone transcription.
                    </div>
                )}

                {/* Transcript stream */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
                    {transcripts.length === 0 && !interimText ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '14px', color: 'var(--slate-600)' }}>
                            <Mic size={36} strokeWidth={1} />
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '13px', marginBottom: '6px' }}>Click &quot;Record&quot; to begin real-time transcription</div>
                                <div style={{ fontSize: '11px', color: 'var(--slate-700)' }}>Uses your browser&apos;s microphone · Web Speech API · No cloud</div>
                            </div>
                        </div>
                    ) : (
                        <>
                            {transcripts.map((entry, idx) => (
                                <div key={entry.id} className="transcript-row anim-fade-in">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.08em', color: ROLE_COLORS[entry.speakerRole] }}>
                                                {entry.speakerRole}
                                            </span>
                                            {entry.language !== 'en' && (
                                                <span style={{ fontSize: '9px', fontWeight: 700, color: '#8b5cf6', background: '#8b5cf611', padding: '1px 5px', borderRadius: '2px', fontFamily: 'var(--font-mono)' }}>
                                                    {entry.language === 'hi' ? 'हि' : 'HI+EN'}
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                            <span style={{ fontSize: '10px', color: 'var(--slate-600)', fontFamily: 'var(--font-mono)' }}>{idx + 1}</span>
                                            <span style={{ fontSize: '10px', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>{entry.timestamp}</span>
                                        </div>
                                    </div>
                                    <p style={{
                                        fontSize: '13px', color: 'var(--slate-200)', lineHeight: 1.65,
                                        fontFamily: entry.language !== 'en' ? "'Noto Sans Devanagari', var(--font-sans)" : 'var(--font-sans)',
                                    }}>
                                        {entry.text}
                                    </p>
                                    <div style={{ marginTop: '3px', fontSize: '10px', color: 'var(--slate-700)', fontFamily: 'var(--font-mono)' }}>
                                        ~{entry.tokenCount} tokens
                                    </div>
                                </div>
                            ))}

                            {/* Interim text (in-progress speech) */}
                            {interimText && (
                                <div className="transcript-row" style={{ opacity: 0.55, borderLeft: '3px solid var(--navy-500)' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                                        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.08em', color: ROLE_COLORS[currentRole] }}>{currentRole}</span>
                                        <span style={{ fontSize: '9px', color: '#4ade80', fontFamily: 'var(--font-mono)' }}>● LIVE</span>
                                    </div>
                                    <p style={{ fontSize: '13px', color: 'var(--slate-400)', lineHeight: 1.65, fontStyle: 'italic' }}>
                                        {interimText}
                                    </p>
                                </div>
                            )}
                        </>
                    )}
                    <div ref={transcriptEndRef} />
                </div>

                {/* Status bar */}
                <div style={{ padding: '7px 16px', borderTop: '1px solid var(--navy-800)', background: 'var(--navy-900)', display: 'flex', gap: '16px', alignItems: 'center', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        {isListening ? <Mic size={11} color="#4ade80" /> : <MicOff size={11} color="var(--slate-600)" />}
                        <span style={{ fontSize: '10px', color: isListening ? '#4ade80' : 'var(--slate-600)' }}>
                            {isListening ? 'Web Speech API · Active' : 'Web Speech API · Standby'}
                        </span>
                    </div>
                    <span style={{ fontSize: '10px', color: 'var(--slate-600)' }}>lang: en-IN · Hindi supported</span>
                    <span style={{ fontSize: '10px', color: 'var(--slate-600)', fontFamily: 'var(--font-mono)', marginLeft: 'auto' }}>
                        ~{totalTokens} total tokens
                    </span>
                </div>
            </div>

            {/* ── RIGHT: Analysis + Metrics Panel ───────────────────────────── */}
            <div style={{ width: '320px', minWidth: '320px', background: 'var(--navy-900)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>

                {/* Ollama status */}
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--navy-800)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <Brain size={13} color="var(--navy-300)" />
                        <span className="section-label">Local LLM · Ollama</span>
                        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <div style={{
                                width: '6px', height: '6px', borderRadius: '50%',
                                background: ollamaStatus.status === 'online' ? '#4ade80' : ollamaStatus.status === 'checking' ? '#fbbf24' : '#f87171',
                            }} />
                            <span style={{
                                fontSize: '10px', fontWeight: 700,
                                color: ollamaStatus.status === 'online' ? '#4ade80' : ollamaStatus.status === 'checking' ? '#fbbf24' : '#f87171',
                            }}>
                                {ollamaStatus.status.toUpperCase()}
                            </span>
                        </div>
                    </div>

                    {ollamaStatus.status === 'online' ? (
                        <div style={{ fontSize: '11px', color: 'var(--slate-400)', fontFamily: 'var(--font-mono)', background: 'var(--navy-800)', padding: '6px 8px', borderRadius: '4px' }}>
                            Model: <span style={{ color: '#90b8e8' }}>{ollamaStatus.activeModel}</span>
                        </div>
                    ) : ollamaStatus.status === 'offline' ? (
                        <div style={{ fontSize: '11px', color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', borderRadius: '4px', padding: '8px' }}>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
                                <WifiOff size={11} />
                                Ollama not running
                            </div>
                            <code style={{ fontSize: '10px', color: 'var(--slate-400)', display: 'block' }}>ollama serve</code>
                            <code style={{ fontSize: '10px', color: 'var(--slate-400)', display: 'block' }}>ollama pull phi</code>
                        </div>
                    ) : (
                        <div style={{ fontSize: '11px', color: '#fbbf24' }}>Connecting to Ollama…</div>
                    )}
                </div>

                {/* AI Analysis */}
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--navy-800)', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <Zap size={13} color="var(--navy-300)" />
                        <span className="section-label">AI Legal Analysis</span>
                        {aiStatus === 'processing' && (
                            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <Loader size={11} color="#fbbf24" style={{ animation: 'spin 1s linear infinite' }} />
                                <span style={{ fontSize: '10px', color: '#fbbf24' }}>Processing…</span>
                            </div>
                        )}
                        {aiStatus === 'done' && (
                            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                <CheckCircle size={11} color="#4ade80" />
                                <span style={{ fontSize: '10px', color: '#4ade80' }}>Updated</span>
                            </div>
                        )}
                    </div>

                    {!analysis && aiStatus === 'idle' && (
                        <div style={{ fontSize: '12px', color: 'var(--slate-600)', textAlign: 'center', padding: '20px 0' }}>
                            Analysis will appear after speech is detected
                        </div>
                    )}

                    {analysis?.error && (
                        <div style={{ fontSize: '12px', color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', borderRadius: '4px', padding: '8px', marginBottom: '10px' }}>
                            {analysis.error}
                        </div>
                    )}

                    {analysis && !analysis.error && (
                        <div className="anim-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {/* Summary */}
                            {analysis.summary && (
                                <div style={{ padding: '10px', background: 'var(--navy-800)', borderRadius: '5px' }}>
                                    <div style={{ fontSize: '10px', color: 'var(--navy-300)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: '5px' }}>SUMMARY</div>
                                    <p style={{ fontSize: '12px', color: 'var(--slate-300)', lineHeight: 1.6 }}>{analysis.summary}</p>
                                </div>
                            )}

                            {/* Contradictions */}
                            {analysis.contradictions && analysis.contradictions.length > 0 && analysis.contradictions[0] !== 'None detected' && (
                                <div style={{ padding: '10px', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.25)', borderRadius: '5px' }}>
                                    <div style={{ fontSize: '10px', color: '#f87171', fontWeight: 600, letterSpacing: '0.06em', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                        <AlertTriangle size={10} />CONTRADICTIONS
                                    </div>
                                    {Array.isArray(analysis.contradictions)
                                        ? analysis.contradictions.map((c: string, i: number) => (
                                            <div key={i} style={{ fontSize: '11px', color: 'var(--slate-300)', lineHeight: 1.5, marginBottom: '3px' }}>• {c}</div>
                                        ))
                                        : <div style={{ fontSize: '11px', color: 'var(--slate-300)', lineHeight: 1.5, marginBottom: '3px' }}>• {String(analysis.contradictions)}</div>
                                    }
                                </div>
                            )}

                            {/* Legal issues */}
                            {analysis.legalIssues && analysis.legalIssues.length > 0 && (
                                <div style={{ padding: '10px', background: 'rgba(96,165,250,0.08)', border: '1px solid rgba(96,165,250,0.2)', borderRadius: '5px' }}>
                                    <div style={{ fontSize: '10px', color: '#60a5fa', fontWeight: 600, letterSpacing: '0.06em', marginBottom: '6px' }}>LEGAL ISSUES</div>
                                    {Array.isArray(analysis.legalIssues)
                                        ? analysis.legalIssues.map((issue: string, i: number) => (
                                            <div key={i} style={{ fontSize: '11px', color: 'var(--slate-300)', lineHeight: 1.5, marginBottom: '3px' }}>• {issue}</div>
                                        ))
                                        : <div style={{ fontSize: '11px', color: 'var(--slate-300)', lineHeight: 1.5, marginBottom: '3px' }}>• {String(analysis.legalIssues)}</div>
                                    }
                                </div>
                            )}

                            {/* Recommendation */}
                            {analysis.recommendation && (
                                <div style={{ padding: '10px', background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)', borderRadius: '5px' }}>
                                    <div style={{ fontSize: '10px', color: '#a78bfa', fontWeight: 600, letterSpacing: '0.06em', marginBottom: '5px' }}>JUDICIAL NOTE</div>
                                    <p style={{ fontSize: '11px', color: 'var(--slate-300)', lineHeight: 1.55 }}>{analysis.recommendation}</p>
                                </div>
                            )}

                            {/* Raw fallback */}
                            {analysis.raw && !analysis.summary && (
                                <div style={{ padding: '10px', background: 'var(--navy-800)', borderRadius: '5px' }}>
                                    <div style={{ fontSize: '10px', color: 'var(--navy-300)', fontWeight: 600, letterSpacing: '0.06em', marginBottom: '5px' }}>AI RESPONSE</div>
                                    <p style={{ fontSize: '11px', color: 'var(--slate-300)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{analysis.raw}</p>
                                </div>
                            )}

                            {/* Confidence + model info */}
                            {(analysis.confidence || analysis.model) && (
                                <div style={{ fontSize: '10px', color: 'var(--slate-600)', fontFamily: 'var(--font-mono)', textAlign: 'right' }}>
                                    {analysis.model && <span>{analysis.model}</span>}
                                    {analysis.confidence && <span style={{ marginLeft: '8px' }}>conf: {(analysis.confidence * 100).toFixed(0)}%</span>}
                                    {analysis.inferenceMs && <span style={{ marginLeft: '8px' }}>{analysis.inferenceMs}ms</span>}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Hardware Metrics */}
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--navy-800)', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <Cpu size={13} color="var(--navy-300)" />
                        <span className="section-label">System Metrics</span>
                        {metrics && (
                            <span style={{ marginLeft: 'auto', fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--slate-600)' }}>
                                {formatUptime(metrics.uptime)}
                            </span>
                        )}
                    </div>
                    {metrics ? (
                        <>
                            {[
                                { label: 'CPU', value: metrics.cpuUsage, unit: '%' },
                                { label: 'Memory', value: metrics.memoryUsage, unit: '%' },
                            ].map(({ label, value, unit }) => (
                                <div key={label} style={{ marginBottom: '8px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                                        <span className="section-label">{label}</span>
                                        <span style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', fontWeight: 600, color: getMetricColor(value) }}>
                                            {value.toFixed(1)}<span style={{ fontSize: '9px', color: 'var(--slate-500)', marginLeft: '1px' }}>{unit}</span>
                                        </span>
                                    </div>
                                    <div className="metric-bar">
                                        <div className="metric-bar-fill" style={{ width: `${Math.min(100, value)}%`, background: `linear-gradient(90deg, ${getMetricColor(value)}88, ${getMetricColor(value)})` }} />
                                    </div>
                                </div>
                            ))}
                            <div style={{ marginTop: '6px', padding: '6px 8px', background: 'var(--navy-800)', borderRadius: '4px', fontSize: '11px', color: 'var(--slate-400)', fontFamily: 'var(--font-mono)' }}>
                                {metrics.modelVersion !== 'Not connected' ? `LLM: ${metrics.modelVersion}` : 'LLM: Not connected'}
                                {metrics.inferenceLatency > 0 && <span style={{ color: 'var(--slate-500)', marginLeft: '8px' }}>{metrics.inferenceLatency}ms</span>}
                            </div>
                        </>
                    ) : (
                        <div style={{ fontSize: '12px', color: 'var(--slate-600)' }}>Loading…</div>
                    )}
                </div>

                {/* Session stats */}
                <div style={{ padding: '12px 16px', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <Activity size={13} color="var(--navy-300)" />
                        <span className="section-label">Session Stats</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        {[
                            { label: 'Utterances', value: transcripts.length, color: '#fff' },
                            { label: 'AI Alerts', value: alertCount, color: alertCount > 0 ? '#f87171' : 'var(--slate-400)' },
                            { label: 'Total Tokens', value: totalTokens, color: '#90b8e8' },
                            { label: 'LLM Calls', value: analysis ? 1 : 0, color: 'var(--slate-400)' },
                        ].map(({ label, value, color }) => (
                            <div key={label} style={{ padding: '8px', background: 'var(--navy-800)', borderRadius: '4px', textAlign: 'center' }}>
                                <div style={{ fontSize: '18px', fontWeight: 700, color, fontFamily: 'var(--font-mono)' }}>{value}</div>
                                <div style={{ fontSize: '10px', color: 'var(--slate-500)' }}>{label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
