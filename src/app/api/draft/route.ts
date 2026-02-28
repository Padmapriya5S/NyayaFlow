import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { generateDraftOrder } from '@/lib/LLMService';

// GET /api/draft?sessionId=xxx
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
        return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    }

    try {
        const drafts = await prisma.draftOrder.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'desc' },
        });

        return NextResponse.json({ drafts });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch drafts' }, { status: 500 });
    }
}

// POST /api/draft — generate a new draft order
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { sessionId } = body;

        if (!sessionId) {
            return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
        }

        const session = await prisma.session.findUnique({ where: { id: sessionId } });
        if (!session) {
            return NextResponse.json({ error: 'Session not found' }, { status: 404 });
        }

        const transcriptCount = await prisma.transcript.count({ where: { sessionId } });
        const alertCount = await prisma.alert.count({ where: { sessionId } });
        const recentTranscripts = await prisma.transcript.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'desc' },
            take: 10,
        });

        const transcriptSummary = recentTranscripts
            .map((t) => `[${t.speakerRole}] ${t.speaker}: ${t.text}`)
            .join('\n');

        const durationMs = session.endTime
            ? new Date(session.endTime).getTime() - new Date(session.startTime).getTime()
            : Date.now() - new Date(session.startTime).getTime();

        const draftResult = await generateDraftOrder(
            {
                caseNumber: session.caseNumber,
                judgeName: session.judgeName,
                courtRoom: session.courtRoom,
                district: session.district,
                transcriptCount,
                alertCount,
                sessionDuration: Math.floor(durationMs / 60000),
            },
            transcriptSummary
        );

        // Get latest version for this session
        const latestDraft = await prisma.draftOrder.findFirst({
            where: { sessionId },
            orderBy: { version: 'desc' },
        });
        const version = (latestDraft?.version || 0) + 1;

        const draft = await prisma.draftOrder.create({
            data: {
                sessionId,
                title: draftResult.title,
                content: draftResult.text,
                version,
                status: 'DRAFT',
                tokenCount: draftResult.tokenCount,
                inferenceMs: draftResult.inferenceMs,
            },
        });

        await prisma.auditLog.create({
            data: {
                sessionId,
                action: 'DRAFT_GENERATED',
                actor: 'NyayaMind-v2.1-INT8',
                details: `Draft order v${version} generated. Tokens: ${draftResult.tokenCount}, Inference: ${draftResult.inferenceMs}ms`,
            },
        });

        return NextResponse.json({ draft, sections: draftResult.sections }, { status: 201 });
    } catch (error) {
        console.error('POST /api/draft error:', error);
        return NextResponse.json({ error: 'Failed to generate draft' }, { status: 500 });
    }
}

// PATCH /api/draft — update draft content or status
export async function PATCH(req: NextRequest) {
    try {
        const body = await req.json();
        const { draftId, content, status, reviewedBy } = body;

        if (!draftId) {
            return NextResponse.json({ error: 'draftId required' }, { status: 400 });
        }

        const draft = await prisma.draftOrder.update({
            where: { id: draftId },
            data: {
                ...(content && { content }),
                ...(status && { status }),
                ...(reviewedBy && { reviewedBy, reviewedAt: new Date() }),
            },
        });

        await prisma.auditLog.create({
            data: {
                sessionId: draft.sessionId,
                action: 'DRAFT_UPDATED',
                actor: reviewedBy || 'COURT_OPERATOR',
                details: `Draft ${draftId} updated. Status: ${draft.status}`,
            },
        });

        return NextResponse.json({ draft });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to update draft' }, { status: 500 });
    }
}
