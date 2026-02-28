'use client';

import { useState, useEffect, useCallback } from 'react';
import {
    AlertTriangle, CheckCircle, Filter, RefreshCw,
    Brain, Scale, Shield, FileSearch,
} from 'lucide-react';

interface Alert {
    id: string;
    sessionId: string;
    type: string;
    severity: string;
    confidence: number;
    explanation: string;
    legalReference: string | null;
    relatedTranscriptIds: string;
    resolved: boolean;
    resolvedAt: string | null;
    createdAt: string;
}

interface Session {
    id: string;
    caseNumber: string;
    judgeName: string;
}

const TYPE_META: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    CONTRADICTION: { label: 'Contradiction', color: '#f87171', icon: AlertTriangle },
    HOSTILE: { label: 'Hostile Witness', color: '#fbbf24', icon: Shield },
    EVIDENCE_MISMATCH: { label: 'Evidence Mismatch', color: '#60a5fa', icon: FileSearch },
    PROCEDURAL: { label: 'Procedural', color: '#a78bfa', icon: Scale },
};

const SEVERITY_COLOR: Record<string, string> = {
    CRITICAL: '#f87171',
    HIGH: '#fb923c',
    MEDIUM: '#fbbf24',
    LOW: '#4ade80',
};

export default function ObservationsPage() {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [selectedSession, setSelectedSession] = useState<string>('');
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [filterType, setFilterType] = useState<string>('');
    const [filterSeverity, setFilterSeverity] = useState<string>('');
    const [showResolved, setShowResolved] = useState(false);
    const [loading, setLoading] = useState(false);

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

    const fetchAlerts = useCallback(async () => {
        if (!selectedSession) return;
        setLoading(true);
        try {
            const params = new URLSearchParams({ sessionId: selectedSession });
            if (filterType) params.set('type', filterType);
            if (filterSeverity) params.set('severity', filterSeverity);
            const res = await fetch(`/api/reason?${params}`);
            const data = await res.json();
            if (data.alerts) setAlerts(data.alerts);
        } catch { }
        setLoading(false);
    }, [selectedSession, filterType, filterSeverity]);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    useEffect(() => {
        fetchAlerts();
    }, [fetchAlerts]);

    const handleResolve = async (alertId: string, resolved: boolean) => {
        try {
            await fetch('/api/reason', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ alertId, resolved }),
            });
            setAlerts((prev) =>
                prev.map((a) =>
                    a.id === alertId ? { ...a, resolved, resolvedAt: resolved ? new Date().toISOString() : null } : a
                )
            );
        } catch { }
    };

    const visible = alerts.filter((a) => showResolved || !a.resolved);
    const resolved = alerts.filter((a) => a.resolved).length;
    const unresolved = alerts.filter((a) => !a.resolved).length;

    const currentSession = sessions.find((s) => s.id === selectedSession);

    return (
        <div style={{ padding: '24px 32px', overflowY: 'auto', height: '100%' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                <div>
                    <h1 style={{ fontSize: '16px', fontWeight: 700, color: '#fff', marginBottom: '2px' }}>
                        AI Observations
                    </h1>
                    <div style={{ fontSize: '11px', color: 'var(--slate-500)' }}>
                        Contradiction detection · Hostile witness flags · Evidence mismatches
                    </div>
                </div>
                <button
                    className="btn-secondary"
                    onClick={fetchAlerts}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                    <RefreshCw size={12} />
                    Refresh
                </button>
            </div>

            {/* Session selector + filters */}
            <div
                style={{
                    display: 'flex',
                    gap: '10px',
                    marginBottom: '16px',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    padding: '12px 16px',
                    background: 'var(--navy-900)',
                    border: '1px solid var(--navy-700)',
                    borderRadius: '6px',
                }}
            >
                <Filter size={12} color="var(--slate-500)" />
                <select
                    value={selectedSession}
                    onChange={(e) => setSelectedSession(e.target.value)}
                    style={{
                        background: 'var(--navy-800)',
                        border: '1px solid var(--navy-600)',
                        borderRadius: '4px',
                        color: 'var(--slate-200)',
                        fontSize: '12px',
                        padding: '5px 10px',
                        cursor: 'pointer',
                    }}
                >
                    {sessions.length === 0 && <option value="">No sessions</option>}
                    {sessions.map((s) => (
                        <option key={s.id} value={s.id}>{s.caseNumber} — {s.judgeName}</option>
                    ))}
                </select>

                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    style={{
                        background: 'var(--navy-800)',
                        border: '1px solid var(--navy-600)',
                        borderRadius: '4px',
                        color: 'var(--slate-200)',
                        fontSize: '12px',
                        padding: '5px 10px',
                        cursor: 'pointer',
                    }}
                >
                    <option value="">All Types</option>
                    <option value="CONTRADICTION">Contradiction</option>
                    <option value="HOSTILE">Hostile Witness</option>
                    <option value="EVIDENCE_MISMATCH">Evidence Mismatch</option>
                    <option value="PROCEDURAL">Procedural</option>
                </select>

                <select
                    value={filterSeverity}
                    onChange={(e) => setFilterSeverity(e.target.value)}
                    style={{
                        background: 'var(--navy-800)',
                        border: '1px solid var(--navy-600)',
                        borderRadius: '4px',
                        color: 'var(--slate-200)',
                        fontSize: '12px',
                        padding: '5px 10px',
                        cursor: 'pointer',
                    }}
                >
                    <option value="">All Severities</option>
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                </select>

                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--slate-400)', cursor: 'pointer', marginLeft: '4px' }}>
                    <input
                        type="checkbox"
                        checked={showResolved}
                        onChange={(e) => setShowResolved(e.target.checked)}
                        style={{ accentColor: 'var(--navy-400)' }}
                    />
                    Show resolved
                </label>

                <div style={{ marginLeft: 'auto', display: 'flex', gap: '12px', fontSize: '12px' }}>
                    <span style={{ color: '#f87171' }}><b>{unresolved}</b> open</span>
                    <span style={{ color: '#4ade80' }}><b>{resolved}</b> resolved</span>
                </div>
            </div>

            {/* Alert cards */}
            {loading ? (
                <div style={{ textAlign: 'center', color: 'var(--slate-600)', padding: '40px', fontSize: '13px' }}>
                    Loading observations…
                </div>
            ) : visible.length === 0 ? (
                <div
                    style={{
                        textAlign: 'center',
                        color: 'var(--slate-600)',
                        padding: '60px 20px',
                        background: 'var(--navy-900)',
                        border: '1px solid var(--navy-700)',
                        borderRadius: '6px',
                    }}
                >
                    <Brain size={32} strokeWidth={1} style={{ marginBottom: '12px', display: 'block', margin: '0 auto 12px' }} />
                    <div style={{ fontSize: '13px' }}>
                        {sessions.length === 0
                            ? 'No sessions found. Start a courtroom session first.'
                            : 'No observations for this session. Start streaming transcript to trigger AI analysis.'}
                    </div>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {visible.map((alert) => {
                        const meta = TYPE_META[alert.type] || { label: alert.type, color: 'var(--slate-400)', icon: AlertTriangle };
                        const Icon = meta.icon;
                        return (
                            <div
                                key={alert.id}
                                className="anim-fade-in"
                                style={{
                                    padding: '16px 18px',
                                    background: 'var(--navy-900)',
                                    border: `1px solid ${alert.resolved ? 'var(--navy-700)' : `${meta.color}40`}`,
                                    borderLeft: `3px solid ${alert.resolved ? 'var(--navy-700)' : meta.color}`,
                                    borderRadius: '6px',
                                    opacity: alert.resolved ? 0.6 : 1,
                                }}
                            >
                                {/* Alert header */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                        <Icon size={14} color={meta.color} />
                                        <span style={{ fontSize: '13px', fontWeight: 700, color: meta.color }}>
                                            {meta.label}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: '10px',
                                                fontWeight: 700,
                                                color: SEVERITY_COLOR[alert.severity] || 'var(--slate-400)',
                                                background: `${SEVERITY_COLOR[alert.severity] || 'transparent'}18`,
                                                border: `1px solid ${SEVERITY_COLOR[alert.severity] || 'transparent'}40`,
                                                padding: '1px 7px',
                                                borderRadius: '3px',
                                            }}
                                        >
                                            {alert.severity}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: '10px',
                                                color: 'var(--slate-500)',
                                                fontFamily: 'var(--font-mono)',
                                                background: 'var(--navy-800)',
                                                padding: '1px 7px',
                                                borderRadius: '3px',
                                            }}
                                        >
                                            {(alert.confidence * 100).toFixed(1)}% confidence
                                        </span>
                                    </div>

                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                        <span style={{ fontSize: '10px', color: 'var(--slate-600)', fontFamily: 'var(--font-mono)' }}>
                                            {new Date(alert.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                                        </span>
                                        <button
                                            onClick={() => handleResolve(alert.id, !alert.resolved)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                padding: '4px 10px',
                                                background: alert.resolved ? 'rgba(248,113,113,0.1)' : 'rgba(74,222,128,0.1)',
                                                color: alert.resolved ? '#f87171' : '#4ade80',
                                                border: `1px solid ${alert.resolved ? 'rgba(248,113,113,0.3)' : 'rgba(74,222,128,0.3)'}`,
                                                borderRadius: '4px',
                                                fontSize: '11px',
                                                fontWeight: 500,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <CheckCircle size={10} />
                                            {alert.resolved ? 'Reopen' : 'Resolve'}
                                        </button>
                                    </div>
                                </div>

                                {/* Explanation */}
                                <p style={{ fontSize: '12px', color: 'var(--slate-300)', lineHeight: 1.65, marginBottom: '10px' }}>
                                    {alert.explanation}
                                </p>

                                {/* Legal ref */}
                                {alert.legalReference && (
                                    <div
                                        style={{
                                            padding: '6px 10px',
                                            background: 'var(--navy-800)',
                                            borderRadius: '4px',
                                            fontSize: '11px',
                                            color: 'var(--slate-500)',
                                            fontFamily: 'var(--font-legal)',
                                            fontStyle: 'italic',
                                        }}
                                    >
                                        ⚖️ {alert.legalReference}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
