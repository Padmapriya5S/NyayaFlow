import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// GET /api/sessions — list all sessions
export async function GET() {
    try {
        const sessions = await prisma.session.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                _count: {
                    select: {
                        transcripts: true,
                        alerts: true,
                        draftOrders: true,
                    },
                },
            },
        });
        return NextResponse.json({ sessions });
    } catch (error) {
        console.error('GET /api/sessions error:', error);
        return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
    }
}

// POST /api/sessions — create a new session
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { caseNumber, judgeName, courtRoom, district } = body;

        if (!caseNumber || !judgeName) {
            return NextResponse.json(
                { error: 'caseNumber and judgeName are required' },
                { status: 400 }
            );
        }

        const session = await prisma.session.create({
            data: {
                caseNumber,
                judgeName,
                courtRoom: courtRoom || 'Courtroom No. 3',
                district: district || 'Patiala House Courts, New Delhi',
                status: 'ACTIVE',
            },
        });

        await prisma.auditLog.create({
            data: {
                sessionId: session.id,
                action: 'SESSION_CREATED',
                actor: 'COURT_OPERATOR',
                details: `New session created for case ${caseNumber} before ${judgeName}`,
            },
        });

        return NextResponse.json({ session }, { status: 201 });
    } catch (error) {
        console.error('POST /api/sessions error:', error);
        return NextResponse.json({ error: 'Failed to create session' }, { status: 500 });
    }
}
