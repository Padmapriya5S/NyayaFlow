'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard,
    Video,
    AlertTriangle,
    FileText,
    Activity,
    Shield,
    Cpu,
    ChevronRight,
} from 'lucide-react';

const NAV_ITEMS = [
    {
        label: 'System Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        description: 'Hardware & session overview',
    },
    {
        label: 'Courtroom Session',
        href: '/session',
        icon: Video,
        description: 'Live transcript streaming',
    },
    {
        label: 'AI Observations',
        href: '/observations',
        icon: AlertTriangle,
        description: 'Contradiction & alerts review',
    },
    {
        label: 'Draft Orders',
        href: '/draft',
        icon: FileText,
        description: 'AI-generated court orders',
    },
];

export default function Sidebar() {
    const pathname = usePathname();

    return (
        <aside
            style={{
                width: '220px',
                minWidth: '220px',
                background: 'var(--navy-900)',
                borderRight: '1px solid var(--navy-700)',
                display: 'flex',
                flexDirection: 'column',
                height: '100vh',
            }}
        >
            {/* Logo */}
            <div
                style={{
                    padding: '20px 16px 16px',
                    borderBottom: '1px solid var(--navy-800)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                    <div
                        style={{
                            width: '32px',
                            height: '32px',
                            background: 'linear-gradient(135deg, var(--navy-500), var(--navy-700))',
                            borderRadius: '6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '1px solid var(--navy-400)',
                        }}
                    >
                        <Shield size={16} color="#90b8e8" />
                    </div>
                    <div>
                        <div
                            style={{
                                fontSize: '15px',
                                fontWeight: 700,
                                color: '#fff',
                                letterSpacing: '-0.02em',
                            }}
                        >
                            NyayaFlow
                        </div>
                        <div
                            style={{
                                fontSize: '10px',
                                color: 'var(--slate-500)',
                                letterSpacing: '0.06em',
                                textTransform: 'uppercase',
                            }}
                        >
                            Judicial AI Terminal
                        </div>
                    </div>
                </div>

                {/* Security status */}
                <div
                    className="security-banner"
                    style={{ marginTop: '12px', fontSize: '10px' }}
                >
                    <div className="pulse-dot" style={{ width: '5px', height: '5px' }} />
                    <span>AES-256 · Offline Mode</span>
                </div>
            </div>

            {/* Navigation */}
            <nav style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
                <div
                    className="section-label"
                    style={{ padding: '0 8px', marginBottom: '8px' }}
                >
                    Navigation
                </div>

                {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                        pathname === item.href || pathname.startsWith(item.href + '/');

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`nav-item ${isActive ? 'active' : ''}`}
                            style={{ marginBottom: '2px', display: 'flex', justifyContent: 'space-between' }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <Icon size={15} />
                                <span>{item.label}</span>
                            </div>
                            {isActive && <ChevronRight size={12} style={{ color: 'var(--slate-400)' }} />}
                        </Link>
                    );
                })}
            </nav>

            {/* System info */}
            <div
                style={{
                    padding: '12px 14px',
                    borderTop: '1px solid var(--navy-800)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <Cpu size={12} color="var(--slate-500)" />
                    <span style={{ fontSize: '11px', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>
                        NyayaMind-v2.1-INT8
                    </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Activity size={12} color="var(--slate-500)" />
                    <span style={{ fontSize: '11px', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>
                        NYAYA-NODE-DL-003
                    </span>
                </div>
                <div
                    style={{
                        marginTop: '10px',
                        padding: '6px 10px',
                        background: 'var(--navy-800)',
                        borderRadius: '4px',
                        fontSize: '10px',
                        color: 'var(--slate-500)',
                        textAlign: 'center',
                    }}
                >
                    v2.1.4 · Build 20260228
                </div>
            </div>
        </aside>
    );
}
