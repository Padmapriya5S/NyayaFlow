'use client';

import { useState, useEffect, useCallback } from 'react';
import {
    Cpu, Activity, HardDrive, Zap, Clock, FileText,
    AlertTriangle, CheckCircle, Wifi, Database, RefreshCw,
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';

interface SystemMetrics {
    npuUtilization: number;
    cpuUsage: number;
    memoryUsage: number;
    inferenceLatency: number;
    modelVersion: string;
    thermalStatus: string;
    storageUsed: number;
    storageTotal: number;
    uptime: number;
    quantization: string;
    deviceId: string;
    powerMode: string;
}

interface SessionRow {
    id: string;
    caseNumber: string;
    judgeName: string;
    courtRoom: string;
    status: string;
    createdAt: string;
    _count: { transcripts: number; alerts: number };
}

interface AuditLog {
    id: string;
    action: string;
    actor: string;
    details: string;
    createdAt: string;
}

interface DashboardStats {
    totalTranscripts: number;
    totalAlerts: number;
    totalDrafts: number;
    storageUsedMB: number;
}

interface MetricsPoint {
    time: string;
    npu: number;
    cpu: number;
    latency: number;
}

function StatCard({
    icon: Icon,
    label,
    value,
    sub,
    color = 'var(--navy-300)',
}: {
    icon: React.ElementType;
    label: string;
    value: string | number;
    sub?: string;
    color?: string;
}) {
    return (
        <div
            style={{
                padding: '16px',
                background: 'var(--navy-900)',
                border: '1px solid var(--navy-700)',
                borderRadius: '6px',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <Icon size={13} color={color} />
                <span className="section-label">{label}</span>
            </div>
            <div style={{ fontSize: '22px', fontWeight: 700, color: '#fff', fontFamily: 'var(--font-mono)' }}>
                {value}
            </div>
            {sub && <div style={{ fontSize: '11px', color: 'var(--slate-500)', marginTop: '3px' }}>{sub}</div>}
        </div>
    );
}

const THERMAL_COLOR: Record<string, string> = {
    NORMAL: '#4ade80',
    WARM: '#fbbf24',
    HOT: '#f87171',
};

const STATUS_COLOR: Record<string, string> = {
    ACTIVE: '#4ade80',
    CLOSED: 'var(--slate-500)',
    PAUSED: '#fbbf24',
};

export default function DashboardPage() {
    const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
    const [history, setHistory] = useState<MetricsPoint[]>([]);
    const [sessions, setSessions] = useState<SessionRow[]>([]);
    const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [lastRefresh, setLastRefresh] = useState('');

    const fetchLiveMetrics = useCallback(async () => {
        try {
            const res = await fetch('/api/metrics?type=live');
            const data = await res.json();
            if (data.metrics) {
                setMetrics(data.metrics);
                const now = new Date();
                const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
                setHistory((prev) => {
                    const next = [
                        ...prev,
                        {
                            time: timeStr,
                            npu: data.metrics.npuUtilization,
                            cpu: data.metrics.cpuUsage,
                            latency: data.metrics.inferenceLatency,
                        },
                    ];
                    return next.slice(-20); // keep last 20 points
                });
                setLastRefresh(timeStr);
            }
        } catch { }
    }, []);

    const fetchHistory = useCallback(async () => {
        try {
            const res = await fetch('/api/metrics?type=history');
            const data = await res.json();
            if (data.sessions) setSessions(data.sessions);
            if (data.auditLogs) setAuditLogs(data.auditLogs);
            if (data.stats) setStats(data.stats);
        } catch { }
    }, []);

    useEffect(() => {
        fetchLiveMetrics();
        fetchHistory();
        const interval = setInterval(fetchLiveMetrics, 2500);
        const slowInterval = setInterval(fetchHistory, 10000);
        return () => {
            clearInterval(interval);
            clearInterval(slowInterval);
        };
    }, [fetchLiveMetrics, fetchHistory]);

    const formatUptime = (s: number) => {
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    };

    return (
        <div style={{ padding: '24px 32px', overflowY: 'auto', height: '100%' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h1 style={{ fontSize: '16px', fontWeight: 700, color: '#fff', marginBottom: '2px' }}>
                        System Dashboard
                    </h1>
                    <div style={{ fontSize: '11px', color: 'var(--slate-500)' }}>
                        Hardware telemetry · Session history · Audit trail
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--slate-500)' }}>
                    <RefreshCw size={11} />
                    Last updated: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--slate-400)' }}>{lastRefresh || '—'}</span>
                </div>
            </div>

            {/* Top stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '20px' }}>
                <StatCard icon={Database} label="Sessions" value={sessions.length} sub="Total recorded" />
                <StatCard icon={FileText} label="Transcripts" value={stats?.totalTranscripts ?? '—'} sub="Utterances stored" />
                <StatCard icon={AlertTriangle} label="AI Alerts" value={stats?.totalAlerts ?? '—'} sub="Contradictions & flags" color="#f87171" />
                <StatCard icon={FileText} label="Draft Orders" value={stats?.totalDrafts ?? '—'} sub="AI-generated" color="#fbbf24" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '16px', marginBottom: '16px' }}>
                {/* Live Metrics Chart */}
                <div
                    style={{
                        padding: '16px 20px',
                        background: 'var(--navy-900)',
                        border: '1px solid var(--navy-700)',
                        borderRadius: '6px',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                        <Activity size={13} color="var(--navy-300)" />
                        <span className="section-label">Live Hardware Telemetry</span>
                        {metrics && (
                            <span
                                style={{
                                    marginLeft: 'auto',
                                    fontSize: '10px',
                                    fontWeight: 600,
                                    color: THERMAL_COLOR[metrics.thermalStatus] || '#4ade80',
                                    fontFamily: 'var(--font-mono)',
                                    background: `${THERMAL_COLOR[metrics.thermalStatus] || '#4ade80'}18`,
                                    border: `1px solid ${THERMAL_COLOR[metrics.thermalStatus] || '#4ade80'}40`,
                                    padding: '2px 8px',
                                    borderRadius: '3px',
                                }}
                            >
                                THERMAL: {metrics.thermalStatus}
                            </span>
                        )}
                    </div>

                    <div style={{ height: '130px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={history} margin={{ top: 2, right: 4, bottom: 2, left: -24 }}>
                                <CartesianGrid strokeDasharray="2 4" stroke="var(--navy-700)" vertical={false} />
                                <XAxis dataKey="time" tick={{ fontSize: 9, fill: 'var(--slate-600)' }} tickLine={false} interval="preserveStartEnd" />
                                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: 'var(--slate-600)' }} tickLine={false} />
                                <Tooltip
                                    contentStyle={{ background: 'var(--navy-800)', border: '1px solid var(--navy-700)', borderRadius: '4px', fontSize: '11px' }}
                                    labelStyle={{ color: 'var(--slate-400)' }}
                                />
                                <Line type="monotone" dataKey="npu" stroke="#90b8e8" strokeWidth={1.5} dot={false} name="NPU %" />
                                <Line type="monotone" dataKey="cpu" stroke="#4ade80" strokeWidth={1.5} dot={false} name="CPU %" />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>

                    <div style={{ display: 'flex', gap: '20px', marginTop: '10px' }}>
                        {[
                            { label: 'NPU', value: metrics?.npuUtilization, unit: '%', color: '#90b8e8' },
                            { label: 'CPU', value: metrics?.cpuUsage, unit: '%', color: '#4ade80' },
                            { label: 'Memory', value: metrics?.memoryUsage, unit: '%', color: '#fbbf24' },
                            { label: 'Latency', value: metrics?.inferenceLatency, unit: 'ms', color: '#60a5fa' },
                        ].map(({ label, value, unit, color }) => (
                            <div key={label}>
                                <div style={{ fontSize: '10px', color: 'var(--slate-500)', marginBottom: '2px' }}>{label}</div>
                                <div style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-mono)', color }}>
                                    {value?.toFixed(1) ?? '—'}<span style={{ fontSize: '9px', color: 'var(--slate-500)', marginLeft: '1px' }}>{unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Node Info Panel */}
                <div
                    style={{
                        padding: '16px',
                        background: 'var(--navy-900)',
                        border: '1px solid var(--navy-700)',
                        borderRadius: '6px',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                        <Cpu size={13} color="var(--navy-300)" />
                        <span className="section-label">Node Information</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {[
                            ['Device ID', metrics?.deviceId || 'NYAYA-NODE-DL-003'],
                            ['Model', metrics?.modelVersion || 'NyayaMind-v2.1-INT8'],
                            ['Quantization', metrics?.quantization || 'INT8 / NPU'],
                            ['Power Mode', metrics?.powerMode || 'Judicial Mode'],
                            ['Uptime', metrics ? formatUptime(metrics.uptime) : '—'],
                            ['Storage', metrics ? `${metrics.storageUsed} / ${metrics.storageTotal} GB` : '—'],
                        ].map(([label, val]) => (
                            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '11px', color: 'var(--slate-500)' }}>{label}</span>
                                <span style={{ fontSize: '11px', color: 'var(--slate-300)', fontFamily: 'var(--font-mono)' }}>{val}</span>
                            </div>
                        ))}
                    </div>

                    <div
                        style={{
                            marginTop: '14px',
                            padding: '8px',
                            background: 'rgba(30, 107, 69, 0.12)',
                            border: '1px solid rgba(74, 222, 128, 0.15)',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                        }}
                    >
                        <Wifi size={11} color="#4ade80" />
                        <span style={{ fontSize: '10px', color: '#4ade80', fontWeight: 600 }}>OFFLINE · AES-256 ACTIVE</span>
                    </div>
                </div>
            </div>

            {/* Sessions table */}
            <div
                style={{
                    marginBottom: '16px',
                    background: 'var(--navy-900)',
                    border: '1px solid var(--navy-700)',
                    borderRadius: '6px',
                    overflow: 'hidden',
                }}
            >
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--navy-700)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Database size={13} color="var(--navy-300)" />
                    <span className="section-label">Recent Sessions</span>
                </div>
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>Case Number</th>
                            <th>Judge</th>
                            <th>Courtroom</th>
                            <th>Transcripts</th>
                            <th>Alerts</th>
                            <th>Status</th>
                            <th>Opened</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sessions.length === 0 ? (
                            <tr>
                                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--slate-600)', padding: '20px' }}>
                                    No sessions recorded yet. Start a session from the Courtroom page.
                                </td>
                            </tr>
                        ) : (
                            sessions.map((s) => (
                                <tr key={s.id}>
                                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--slate-200)' }}>{s.caseNumber}</td>
                                    <td>{s.judgeName}</td>
                                    <td style={{ color: 'var(--slate-400)' }}>{s.courtRoom}</td>
                                    <td style={{ fontFamily: 'var(--font-mono)' }}>{s._count.transcripts}</td>
                                    <td style={{ fontFamily: 'var(--font-mono)', color: s._count.alerts > 0 ? '#f87171' : 'var(--slate-500)' }}>
                                        {s._count.alerts}
                                    </td>
                                    <td>
                                        <span style={{ fontSize: '10px', fontWeight: 700, color: STATUS_COLOR[s.status] || 'var(--slate-400)' }}>
                                            {s.status}
                                        </span>
                                    </td>
                                    <td style={{ fontSize: '11px', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>
                                        {new Date(s.createdAt).toLocaleDateString('en-IN')}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Audit Log */}
            <div
                style={{
                    background: 'var(--navy-900)',
                    border: '1px solid var(--navy-700)',
                    borderRadius: '6px',
                    overflow: 'hidden',
                }}
            >
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--navy-700)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Clock size={13} color="var(--navy-300)" />
                    <span className="section-label">Audit Trail</span>
                </div>
                <div style={{ padding: '8px 0', maxHeight: '200px', overflowY: 'auto' }}>
                    {auditLogs.length === 0 ? (
                        <div style={{ padding: '16px', textAlign: 'center', color: 'var(--slate-600)', fontSize: '12px' }}>
                            No audit events recorded.
                        </div>
                    ) : (
                        auditLogs.map((log) => (
                            <div
                                key={log.id}
                                style={{
                                    padding: '8px 16px',
                                    borderBottom: '1px solid var(--navy-800)',
                                    display: 'flex',
                                    gap: '12px',
                                    alignItems: 'flex-start',
                                }}
                            >
                                <CheckCircle size={12} color="var(--navy-400)" style={{ marginTop: '2px', flexShrink: 0 }} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '2px' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--slate-200)', fontFamily: 'var(--font-mono)' }}>
                                            {log.action}
                                        </span>
                                        <span style={{ fontSize: '10px', color: 'var(--slate-500)' }}>by {log.actor}</span>
                                    </div>
                                    <div style={{ fontSize: '11px', color: 'var(--slate-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {log.details}
                                    </div>
                                </div>
                                <span style={{ fontSize: '10px', color: 'var(--slate-600)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                                    {new Date(log.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
