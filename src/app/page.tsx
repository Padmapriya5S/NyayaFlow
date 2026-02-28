'use client';

import Link from 'next/link';
import { Shield, Zap, Brain, FileText, Activity, ChevronRight, Lock, WifiOff, Cpu } from 'lucide-react';

const FEATURES = [
  {
    icon: Brain,
    title: 'AI Contradiction Detection',
    description: 'NyayaMind-v2.1 automatically flags inconsistencies in witness testimony in real-time with semantic confidence scoring.',
    color: '#90b8e8',
  },
  {
    icon: Zap,
    title: 'NPU-Accelerated Inference',
    description: 'INT8 quantized model runs locally at 42 tok/s on Intel NPU — zero cloud dependency, zero data leakage.',
    color: '#4ade80',
  },
  {
    icon: FileText,
    title: 'Draft Order Generation',
    description: 'Auto-generate court orders from live session transcripts, including contradiction summaries and directions.',
    color: '#fbbf24',
  },
  {
    icon: Lock,
    title: 'AES-256 Encrypted Storage',
    description: 'All recordings, transcripts, and AI outputs stored on-device with full encryption. No data ever leaves the node.',
    color: '#a78bfa',
  },
];

const STATS = [
  { value: '4.2%', label: 'ASR Word Error Rate', sub: 'Legal domain Hindi/EN' },
  { value: '42', label: 'Tokens / Second', sub: 'INT8 NPU-accelerated' },
  { value: '< 250ms', label: 'Inference Latency', sub: 'Per analysis call' },
  { value: '100%', label: 'Offline Operation', sub: 'Air-gapped deployment' },
];

export default function HomePage() {
  return (
    <div style={{ padding: '32px 40px', maxWidth: '960px', margin: '0 auto' }}>
      {/* Hero */}
      <div
        style={{
          padding: '36px',
          background: 'linear-gradient(135deg, var(--navy-800) 0%, var(--navy-900) 100%)',
          border: '1px solid var(--navy-700)',
          borderRadius: '8px',
          marginBottom: '28px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Decorative grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'linear-gradient(var(--navy-700) 1px, transparent 1px), linear-gradient(90deg, var(--navy-700) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
            opacity: 0.15,
          }}
        />
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                background: 'linear-gradient(135deg, var(--navy-500), var(--navy-700))',
                borderRadius: '8px',
                border: '1px solid var(--navy-400)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Shield size={22} color="#90b8e8" />
            </div>
            <div>
              <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>
                NyayaFlow Judicial AI Terminal
              </h1>
              <div style={{ fontSize: '12px', color: 'var(--slate-500)', marginTop: '2px' }}>
                On-device · Offline · Encrypted · NPU-Accelerated
              </div>
            </div>
          </div>

          <p style={{ fontSize: '14px', color: 'var(--slate-300)', lineHeight: 1.7, maxWidth: '620px', marginBottom: '24px' }}>
            NyayaFlow is an AI-powered judicial assistance system deployed on edge hardware at Indian District Courts.
            It performs real-time multilingual transcription, contradiction detection, and AI-assisted draft order generation
            — entirely offline with cryptographic data integrity.
          </p>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link
              href="/session"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 20px',
                background: 'var(--navy-500)',
                color: '#fff',
                border: '1px solid var(--navy-400)',
                borderRadius: '5px',
                fontSize: '13px',
                fontWeight: 600,
                textDecoration: 'none',
                transition: 'all 0.15s',
              }}
            >
              Open Courtroom Session
              <ChevronRight size={14} />
            </Link>
            <Link
              href="/dashboard"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 20px',
                background: 'transparent',
                color: 'var(--slate-300)',
                border: '1px solid var(--navy-600)',
                borderRadius: '5px',
                fontSize: '13px',
                fontWeight: 500,
                textDecoration: 'none',
              }}
            >
              System Dashboard
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '12px',
          marginBottom: '28px',
        }}
      >
        {STATS.map((s) => (
          <div
            key={s.label}
            style={{
              padding: '16px',
              background: 'var(--navy-900)',
              border: '1px solid var(--navy-700)',
              borderRadius: '6px',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#fff', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>
              {s.value}
            </div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--slate-300)', marginBottom: '2px' }}>{s.label}</div>
            <div style={{ fontSize: '10px', color: 'var(--slate-500)' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Features Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '14px',
          marginBottom: '28px',
        }}
      >
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              style={{
                padding: '20px',
                background: 'var(--navy-900)',
                border: '1px solid var(--navy-700)',
                borderRadius: '6px',
              }}
            >
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '6px',
                    background: `${f.color}18`,
                    border: `1px solid ${f.color}40`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={17} color={f.color} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#fff', marginBottom: '6px' }}>
                    {f.title}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--slate-400)', lineHeight: 1.6 }}>
                    {f.description}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Nav */}
      <div
        style={{
          padding: '16px 20px',
          background: 'var(--navy-900)',
          border: '1px solid var(--navy-700)',
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div className="pulse-dot" style={{ width: '6px', height: '6px' }} />
          <span style={{ fontSize: '12px', color: 'var(--slate-400)' }}>
            System ready · Node: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--slate-300)' }}>NYAYA-NODE-DL-003</span>
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <WifiOff size={12} color="#4ade80" />
          <span style={{ fontSize: '11px', color: '#4ade80', fontWeight: 500 }}>OFFLINE MODE ACTIVE</span>
        </div>
      </div>
    </div>
  );
}
