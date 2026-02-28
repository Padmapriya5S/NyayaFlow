import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateMetrics } from '@/lib/MetricsService';

// GET /api/metrics — get real-time system metrics + session history
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type'); // 'live' | 'history' | 'all'

    try {
        if (type === 'live') {
            const metrics = generateMetrics();
            // Persist snapshot every ~10 calls (by checking random threshold)
            if (Math.random() < 0.1) {
                await prisma.systemMetric.create({
                    data: {
                        npuUtilization: metrics.npuUtilization,
                        cpuUsage: metrics.cpuUsage,
                        memoryUsage: metrics.memoryUsage,
                        inferenceLatency: metrics.inferenceLatency,
                        modelVersion: metrics.modelVersion,
                    },
                }).catch(() => { /* ignore */ });
            }
            return NextResponse.json({ metrics });
        }


        if (type === 'history') {
            const sessions = await prisma.session.findMany({
                orderBy: { createdAt: 'desc' },
                take: 10,
                include: {
                    _count: {
                        select: { transcripts: true, alerts: true },
                    },
                },
            });

            const auditLogs = await prisma.auditLog.findMany({
                orderBy: { createdAt: 'desc' },
                take: 20,
            });

            // Storage stats
            const totalTranscripts = await prisma.transcript.count();
            const totalAlerts = await prisma.alert.count();
            const totalDrafts = await prisma.draftOrder.count();

            return NextResponse.json({
                sessions,
                auditLogs,
                stats: {
                    totalTranscripts,
                    totalAlerts,
                    totalDrafts,
                    storageUsedMB: Math.round((totalTranscripts * 0.4 + totalDrafts * 12) * 10) / 10,
                },
            });
        }

        // Default: both + recent metrics
        const metrics = generateMetrics();
        const recentMetrics = await prisma.systemMetric.findMany({
            orderBy: { createdAt: 'desc' },
            take: 30,
        });

        return NextResponse.json({ metrics, recentMetrics });
    } catch (error) {
        console.error('GET /api/metrics error:', error);
        return NextResponse.json({ error: 'Failed to fetch metrics' }, { status: 500 });
    }
}
