import { NextRequest, NextResponse } from 'next/server';

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';
const PREFERRED_MODELS = ['phi3', 'phi', 'llama3', 'llama3.2', 'mistral', 'gemma'];

// Detect which model is available on this Ollama instance
async function detectModel(): Promise<string> {
    try {
        const res = await fetch(`${OLLAMA_BASE}/api/tags`);
        if (!res.ok) throw new Error('Ollama not reachable');
        const data: { models?: { name: string }[] } = await res.json();
        const available = (data.models || []).map((m) => m.name.split(':')[0].toLowerCase());
        for (const preferred of PREFERRED_MODELS) {
            const match = available.find((n) => n.includes(preferred));
            if (match) return data.models!.find((m) => m.name.split(':')[0].toLowerCase().includes(preferred))!.name;
        }
        // Fallback: use whatever is first
        if (data.models && data.models.length > 0) return data.models[0].name;
    } catch {
        // Ollama offline
    }
    return 'phi';
}

function buildLegalPrompt(transcript: string, mode: 'analysis' | 'contradiction' | 'summary'): string {
    if (mode === 'analysis') {
        return `You are NyayaMind, an AI judicial assistant for Indian District Courts. Analyze the following courtroom transcript excerpt and provide a structured legal analysis.

TRANSCRIPT:
${transcript}

Respond in this EXACT JSON format (no markdown, no extra text):
{
  "summary": "2-3 sentence factual summary of what was said",
  "legalIssues": ["issue 1", "issue 2"],
  "contradictions": ["any inconsistency detected or 'None detected'"],
  "procedural": "Any procedural observation or 'None'",
  "confidence": 0.85,
  "recommendation": "Brief judicial note for the presiding officer"
}`;
    }

    if (mode === 'contradiction') {
        return `You are NyayaMind, an AI judicial assistant. Analyze this transcript for contradictions, perjury, or inconsistencies under Indian Evidence Act 1872.

TRANSCRIPT:
${transcript}

Respond in this EXACT JSON format (no markdown, no extra text):
{
  "contradictionDetected": true,
  "contradictionType": "TEMPORAL|FACTUAL|IDENTITY|NONE",
  "severity": "CRITICAL|HIGH|MEDIUM|LOW|NONE",
  "confidence": 0.87,
  "explanation": "Concise explanation of what contradicts what",
  "legalReference": "Relevant section of Indian Evidence Act or IPC if applicable"
}`;
    }

    // summary mode
    return `You are NyayaMind, a legal AI assistant for Indian courts. Summarize this courtroom transcript in 1-2 sentences for the court record. Be factual, concise, and formal.

TRANSCRIPT:
${transcript}

Reply with ONLY the summary text, no JSON, no preamble.`;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { transcript, mode = 'analysis', sessionId } = body as {
            transcript: string;
            mode?: 'analysis' | 'contradiction' | 'summary';
            sessionId?: string;
        };

        if (!transcript || transcript.trim().length < 5) {
            return NextResponse.json({ error: 'Transcript too short' }, { status: 400 });
        }

        const model = 'gemini-2.5-flash';
        const prompt = buildLegalPrompt(transcript.slice(0, 4000), mode);

        const startTime = Date.now();

        const { GoogleGenAI } = await import('@google/genai');
        const ai = new GoogleGenAI({ apiKey: 'AIzaSyD8yQZSuvy0eUTzYysELUqwz8R56Nzr1tw' });

        const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
            config: {
                temperature: 0.1,
            }
        });

        const rawResponse = response.text || '';
        const inferenceMs = Date.now() - startTime;

        // Try to parse JSON response for structured modes
        let parsed = null;
        if (mode !== 'summary') {
            try {
                // Extract JSON from response (model may add extra text)
                const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    parsed = JSON.parse(jsonMatch[0]);

                    // IF we detected a contradiction, save it to the DB so dashboard/observations pick it up
                    if (sessionId && parsed) {
                        const { prisma } = await import('@/lib/db');

                        // Handle standard analysis mode format
                        if (mode === 'analysis' && Array.isArray(parsed.contradictions)) {
                            const actualContradictions = parsed.contradictions.filter((c: string) =>
                                c && c.toLowerCase() !== 'none detected' && c.toLowerCase() !== 'none'
                            );

                            if (actualContradictions.length > 0) {
                                await prisma.alert.create({
                                    data: {
                                        sessionId,
                                        type: 'CONTRADICTION',
                                        severity: 'HIGH',
                                        confidence: parsed.confidence || 0.8,
                                        explanation: actualContradictions.join(' | '),
                                        relatedTranscriptIds: 'recent',
                                        legalReference: parsed.legalIssues?.[0] || 'Indian Evidence Act',
                                    }
                                });
                            }
                        }

                        // Handle strict contradiction mode format
                        if (mode === 'contradiction' && parsed.contradictionDetected && parsed.contradictionType !== 'NONE') {
                            await prisma.alert.create({
                                data: {
                                    sessionId,
                                    type: parsed.contradictionType === 'IDENTITY' ? 'HOSTILE' : 'CONTRADICTION',
                                    severity: parsed.severity || 'HIGH',
                                    confidence: parsed.confidence || 0.85,
                                    explanation: parsed.explanation || 'Inconsistency detected',
                                    relatedTranscriptIds: 'recent',
                                    legalReference: parsed.legalReference || 'Indian Evidence Act',
                                }
                            });
                        }
                    }
                }
            } catch (e) {
                // If parsing fails, return raw text
                console.error("Failed to parse LLM JSON", e);
            }
        }


        return NextResponse.json({
            response: rawResponse,
            parsed,
            model,
            inferenceMs,
            mode,
            sessionId,
        });

    } catch (err) {
        const errMessage = err instanceof Error ? err.message : 'Unknown error';
        if (errMessage.includes('timeout') || errMessage.includes('abort')) {
            return NextResponse.json({ error: 'Ollama timed out. Make sure the model is loaded.' }, { status: 504 });
        }
        return NextResponse.json({ error: errMessage }, { status: 500 });
    }
}

// GET: check status + list active model
export async function GET() {
    return NextResponse.json({
        status: 'online',
        ollamaUrl: 'cloud.google.com/genai',
        models: [{ name: 'gemini-2.5-flash', size: 0 }],
        activeModel: 'gemini-2.5-flash',
    });
}
