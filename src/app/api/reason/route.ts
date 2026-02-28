import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// GET /api/reason?sessionId=xxx
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');
    const type = searchParams.get('type'); // optional filter
    const severity = searchParams.get('severity'); // optional filter

    if (!sessionId) {
        return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    }

    try {
        const where: Record<string, unknown> = { sessionId };
        if (type) where.type = type;
        if (severity) where.severity = severity;

        const alerts = await prisma.alert.findMany({
            where,
            orderBy: { createdAt: 'desc' },
        });

        return NextResponse.json({ alerts });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch alerts' }, { status: 500 });
    }
}

// PATCH /api/reason — resolve an alert
export async function PATCH(req: NextRequest) {
    try {
        const body = await req.json();
        const { alertId, resolved } = body;

        if (!alertId) {
            return NextResponse.json({ error: 'alertId required' }, { status: 400 });
        }

        const alert = await prisma.alert.update({
            where: { id: alertId },
            data: {
                resolved,
                resolvedAt: resolved ? new Date() : null,
            },
        });

        await prisma.auditLog.create({
            data: {
                sessionId: alert.sessionId,
                action: resolved ? 'ALERT_RESOLVED' : 'ALERT_REOPENED',
                actor: 'JUDGE_OPERATOR',
                details: `Alert ${alertId} marked as ${resolved ? 'resolved' : 'unresolved'}`,
            },
        });

        return NextResponse.json({ alert });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to update alert' }, { status: 500 });
    }
}
