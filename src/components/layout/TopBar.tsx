'use client';

import { useState, useEffect } from 'react';
import { Lock, Wifi, WifiOff, Clock, ChevronDown } from 'lucide-react';

export default function TopBar() {
    const [time, setTime] = useState('');
    const [date, setDate] = useState('');

    useEffect(() => {
        const update = () => {
            const now = new Date();
            setTime(
                now.toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                })
            );
            setDate(
                now.toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                })
            );
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, []);

    return (
        <header
            className="nyaya-header-bar"
            style={{
                height: '48px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 20px',
                flexShrink: 0,
            }}
        >
            {/* Left: Court info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--slate-500)' }}>
                        COURT:
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--slate-300)', fontWeight: 500 }}>
                        Patiala House Courts — New Delhi
                    </span>
                </div>
                <div
                    style={{
                        width: '1px',
                        height: '16px',
                        background: 'var(--navy-700)',
                    }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--slate-500)' }}>
                        SESSION:
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--slate-300)', fontFamily: 'var(--font-mono)', fontWeight: 500 }}>
                        NYF-2026-0228
                    </span>
                </div>
            </div>

            {/* Right: Status indicators */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {/* Offline indicator */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <WifiOff size={13} color="#4ade80" />
                    <span style={{ fontSize: '11px', color: '#4ade80', fontWeight: 500 }}>
                        OFFLINE
                    </span>
                </div>

                <div style={{ width: '1px', height: '14px', background: 'var(--navy-700)' }} />

                {/* Encryption */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Lock size={12} color="var(--slate-400)" />
                    <span style={{ fontSize: '11px', color: 'var(--slate-400)' }}>
                        AES-256
                    </span>
                </div>

                <div style={{ width: '1px', height: '14px', background: 'var(--navy-700)' }} />

                {/* Clock */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={12} color="var(--slate-400)" />
                    <span
                        style={{
                            fontSize: '12px',
                            color: 'var(--slate-300)',
                            fontFamily: 'var(--font-mono)',
                            letterSpacing: '0.05em',
                        }}
                    >
                        {time}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--slate-500)' }}>
                        {date}
                    </span>
                </div>

                <div style={{ width: '1px', height: '14px', background: 'var(--navy-700)' }} />

                {/* User */}
                <button
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: 'var(--navy-800)',
                        border: '1px solid var(--navy-700)',
                        borderRadius: '4px',
                        padding: '4px 10px',
                        cursor: 'pointer',
                        color: 'var(--slate-300)',
                        fontSize: '12px',
                    }}
                >
                    <span>Registrar Office</span>
                    <ChevronDown size={11} />
                </button>
            </div>
        </header>
    );
}
