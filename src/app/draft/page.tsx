'use client';

import { useState, useEffect, useCallback } from 'react';
import {
    FileText, Zap, Clock, CheckCircle, Download,
    ChevronRight, Loader, Scale,
} from 'lucide-react';

interface DraftOrder {
    id: string;
    sessionId: string;
    title: string;
    content: string;
    version: number;
    status: string;
    reviewedBy: string | null;
    reviewedAt: string | null;
    tokenCount: number;
    inferenceMs: number;
    createdAt: string;
}

interface Session {
    id: string;
    caseNumber: string;
    judgeName: string;
    courtRoom: string;
}

const STATUS_COLOR: Record<string, string> = {
    DRAFT: '#fbbf24',
    REVIEWED: '#4ade80',
    APPROVED: '#90b8e8',
    ARCHIVED: 'var(--slate-500)',
};

export default function DraftPage() {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [selectedSession, setSelectedSession] = useState<string>('');
    const [drafts, setDrafts] = useState<DraftOrder[]>([]);
    const [activeDraft, setActiveDraft] = useState<DraftOrder | null>(null);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState('');

    const fetchSessions = useCallback(async () => {
        try {
            const res = await fetch('/api/sessions');
            const data = await res.json();
            if (data.sessions) {
                setSessions(data.sessions);
                if (data.sessions.length > 0 && !selectedSession) {
                    setSelectedSession(data.sessions[0].id);
                }
            }
        } catch { }
    }, [selectedSession]);

    const fetchDrafts = useCallback(async () => {
        if (!selectedSession) return;
        try {
            const res = await fetch(`/api/draft?sessionId=${selectedSession}`);
            const data = await res.json();
            if (data.drafts) {
                setDrafts(data.drafts);
                if (data.drafts.length > 0 && !activeDraft) {
                    setActiveDraft(data.drafts[0]);
                }
            }
        } catch { }
    }, [selectedSession, activeDraft]);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    useEffect(() => {
        setActiveDraft(null);
        fetchDrafts();
    }, [selectedSession]);

    const handleGenerate = async () => {
        if (!selectedSession || generating) return;
        setGenerating(true);
        setError('');
        try {
            const res = await fetch('/api/draft', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: selectedSession }),
            });
            const data = await res.json();
            if (data.draft) {
                setDrafts((prev) => [data.draft, ...prev]);
                setActiveDraft(data.draft);
            } else if (data.error) {
                setError(data.error);
            }
        } catch {
            setError('Failed to generate draft. Please try again.');
        }
        setGenerating(false);
    };

    const handleMarkReviewed = async (draftId: string) => {
        try {
            const res = await fetch('/api/draft', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ draftId, status: 'REVIEWED', reviewedBy: 'Hon. Presiding Officer' }),
            });
            const data = await res.json();
            if (data.draft) {
                setDrafts((prev) => prev.map((d) => (d.id === draftId ? data.draft : d)));
                if (activeDraft?.id === draftId) setActiveDraft(data.draft);
            }
        } catch { }
    };

    const handleDownload = (draft: DraftOrder) => {
        const blob = new Blob([draft.content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${draft.title.replace(/[^a-z0-9]/gi, '_')}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const currentSession = sessions.find((s) => s.id === selectedSession);

    return (
        <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
            {/* Left panel — draft list */}
            <div
                style={{
                    width: '280px',
                    minWidth: '280px',
                    background: 'var(--navy-900)',
                    borderRight: '1px solid var(--navy-700)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflowY: 'auto',
                }}
            >
                <div style={{ padding: '16px', borderBottom: '1px solid var(--navy-700)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                        <Scale size={13} color="var(--navy-300)" />
                        <span className="section-label">Draft Orders</span>
                    </div>

                    <select
                        value={selectedSession}
                        onChange={(e) => setSelectedSession(e.target.value)}
                        style={{
                            width: '100%',
                            background: 'var(--navy-800)',
                            border: '1px solid var(--navy-600)',
                            borderRadius: '4px',
                            color: 'var(--slate-200)',
                            fontSize: '12px',
                            padding: '6px 10px',
                            cursor: 'pointer',
                            marginBottom: '10px',
                        }}
                    >
                        {sessions.length === 0 && <option value="">No sessions</option>}
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>{s.caseNumber}</option>
                        ))}
                    </select>

                    <button
                        className="btn-primary"
                        onClick={handleGenerate}
                        disabled={!selectedSession || generating}
                        style={{ width: '100%', justifyContent: 'center' }}
                    >
                        {generating ? (
                            <>
                                <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} />
                                Generating…
                            </>
                        ) : (
                            <>
                                <Zap size={13} />
                                Generate New Draft
                            </>
                        )}
                    </button>
                    {error && (
                        <div style={{ marginTop: '8px', fontSize: '11px', color: '#f87171' }}>{error}</div>
                    )}
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
                    {drafts.length === 0 ? (
                        <div style={{ padding: '20px 16px', textAlign: 'center', color: 'var(--slate-600)', fontSize: '12px' }}>
                            No drafts yet. Generate a draft from the active session.
                        </div>
                    ) : (
                        drafts.map((d) => (
                            <button
                                key={d.id}
                                onClick={() => setActiveDraft(d)}
                                style={{
                                    width: '100%',
                                    padding: '10px 14px',
                                    background: activeDraft?.id === d.id ? 'var(--navy-800)' : 'transparent',
                                    border: 'none',
                                    borderBottom: '1px solid var(--navy-800)',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    borderLeft: activeDraft?.id === d.id ? '2px solid var(--navy-400)' : '2px solid transparent',
                                }}
                            >
                                <div style={{ flex: 1, minWidth: 0, marginRight: '8px' }}>
                                    <div style={{ fontSize: '12px', fontWeight: 500, color: activeDraft?.id === d.id ? '#fff' : 'var(--slate-300)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '3px' }}>
                                        v{d.version} — {d.title.split('—')[0].trim()}
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                        <span style={{ fontSize: '10px', fontWeight: 700, color: STATUS_COLOR[d.status] || 'var(--slate-400)' }}>
                                            {d.status}
                                        </span>
                                        <span style={{ fontSize: '10px', color: 'var(--slate-600)', fontFamily: 'var(--font-mono)' }}>
                                            {d.tokenCount}t · {d.inferenceMs}ms
                                        </span>
                                    </div>
                                </div>
                                <ChevronRight size={12} color="var(--slate-600)" style={{ marginTop: '2px', flexShrink: 0 }} />
                            </button>
                        ))
                    )}
                </div>
            </div>

            {/* Right panel — draft viewer */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {activeDraft ? (
                    <>
                        {/* Draft header */}
                        <div
                            style={{
                                padding: '12px 20px',
                                borderBottom: '1px solid var(--navy-700)',
                                background: 'var(--navy-900)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexShrink: 0,
                            }}
                        >
                            <div>
                                <div style={{ fontSize: '13px', fontWeight: 600, color: '#fff', marginBottom: '2px' }}>
                                    {activeDraft.title}
                                </div>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                    <span style={{ fontSize: '10px', fontWeight: 700, color: STATUS_COLOR[activeDraft.status] || 'var(--slate-400)' }}>
                                        {activeDraft.status}
                                    </span>
                                    <span style={{ fontSize: '10px', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>
                                        {activeDraft.tokenCount} tokens · {activeDraft.inferenceMs}ms inference
                                    </span>
                                    <span style={{ fontSize: '10px', color: 'var(--slate-600)' }}>
                                        Generated by NyayaMind-v2.1-INT8
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '8px' }}>
                                {activeDraft.status === 'DRAFT' && (
                                    <button
                                        className="btn-secondary"
                                        onClick={() => handleMarkReviewed(activeDraft.id)}
                                        style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
                                    >
                                        <CheckCircle size={12} />
                                        Mark Reviewed
                                    </button>
                                )}
                                <button
                                    className="btn-secondary"
                                    onClick={() => handleDownload(activeDraft)}
                                    style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
                                >
                                    <Download size={12} />
                                    Export
                                </button>
                            </div>
                        </div>

                        {/* Draft content */}
                        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px' }}>
                            <div className="legal-document" style={{ maxWidth: '700px', margin: '0 auto' }}>
                                {activeDraft.content.split('\n\n---\n\n').map((section, idx) => {
                                    const lines = section.split('\n');
                                    const headingLine = lines.find((l) => l.startsWith('## '));
                                    const heading = headingLine ? headingLine.replace('## ', '') : '';
                                    const body = lines.filter((l) => !l.startsWith('## ')).join('\n').trim();
                                    return (
                                        <div key={idx}>
                                            {heading && <h2>{heading}</h2>}
                                            <div style={{ whiteSpace: 'pre-wrap' }}>{body}</div>
                                            {idx < activeDraft.content.split('\n\n---\n\n').length - 1 && <hr />}
                                        </div>
                                    );
                                })}
                            </div>

                            {activeDraft.reviewedBy && (
                                <div
                                    style={{
                                        maxWidth: '700px',
                                        margin: '24px auto 0',
                                        padding: '10px 14px',
                                        background: 'rgba(74, 222, 128, 0.08)',
                                        border: '1px solid rgba(74, 222, 128, 0.2)',
                                        borderRadius: '5px',
                                        display: 'flex',
                                        gap: '8px',
                                        alignItems: 'center',
                                    }}
                                >
                                    <CheckCircle size={13} color="#4ade80" />
                                    <span style={{ fontSize: '12px', color: '#4ade80' }}>
                                        Reviewed by {activeDraft.reviewedBy} on{' '}
                                        {activeDraft.reviewedAt
                                            ? new Date(activeDraft.reviewedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
                                            : '—'}
                                    </span>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div
                        style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--slate-600)',
                            gap: '12px',
                        }}
                    >
                        <FileText size={40} strokeWidth={1} />
                        <div style={{ fontSize: '13px' }}>
                            {sessions.length === 0
                                ? 'Create a session first, then generate a draft order.'
                                : 'Select a draft from the panel, or generate a new one.'}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
