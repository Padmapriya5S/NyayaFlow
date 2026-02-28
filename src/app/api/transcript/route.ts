import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// GET: fetch transcripts for a session
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam) : 200;

    if (!sessionId) {
        return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    }

    try {
        const transcripts = await prisma.transcript.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'asc' },
            take: limit,
        });

        const total = await prisma.transcript.count({ where: { sessionId } });

        return NextResponse.json({ transcripts, total });
    } catch (err) {
        console.error('[transcript GET]', err);
        return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }
}

// POST: save a real transcript utterance (from Web Speech API)
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            sessionId,
            speaker = 'Participant',
            speakerRole = 'UNKNOWN',
            text,
            language = 'en',
            tokenCount = 0,
        } = body as {
            sessionId: string;
            speaker?: string;
            speakerRole?: string;
            text: string;
            language?: string;
            tokenCount?: number;
        };

        if (!sessionId || !text?.trim()) {
            return NextResponse.json({ error: 'sessionId and text are required' }, { status: 400 });
        }

        // Verify session exists
        const session = await prisma.session.findUnique({ where: { id: sessionId } });
        if (!session) {
            return NextResponse.json({ error: 'Session not found' }, { status: 404 });
        }

        const transcript = await prisma.transcript.create({
            data: {
                sessionId,
                speaker,
                speakerRole,
                text: text.trim(),
                language,
                tokenCount,
            },
        });

        await prisma.auditLog.create({
            data: {
                sessionId,
                action: 'TRANSCRIPT_SAVED',
                actor: 'WebSpeechAPI',
                details: `Utterance saved: ${text.slice(0, 80)}${text.length > 80 ? '…' : ''}`,
            },
        });

        return NextResponse.json({ transcript });
    } catch (err) {
        console.error('[transcript POST]', err);
        return NextResponse.json({ error: 'Failed to save transcript' }, { status: 500 });
    }
}
