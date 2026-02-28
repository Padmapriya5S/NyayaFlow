/**
 * NyayaMind LLM Service
 * Thin wrapper. Actual inference is handled by local Ollama via /api/llm.
 * This module exists for server-side calls where Ollama can be reached directly.
 */

import { GoogleGenAI } from '@google/genai';

const apiKey = 'AIzaSyD8yQZSuvy0eUTzYysELUqwz8R56Nzr1tw';
const ai = new GoogleGenAI({ apiKey });

export interface LLMInferenceResult {
    text: string;
    tokenCount: number;
    inferenceMs: number;
    modelVersion: string;
    parsed?: unknown;
}

export async function callOllama(
    prompt: string,
    model: string = 'gemini-2.5-flash'
): Promise<LLMInferenceResult> {
    const start = Date.now();

    // Fallback model replacement: Always use gemini if local is requested
    const actualModel = 'gemini-2.5-flash';

    try {
        const response = await ai.models.generateContent({
            model: actualModel,
            contents: prompt,
            config: {
                temperature: 0.1,
            }
        });

        const text = response.text || '';
        const inferenceMs = Date.now() - start;

        return {
            text,
            tokenCount: Math.ceil(text.length / 4), // Rough estimate
            inferenceMs,
            modelVersion: actualModel,
        };
    } catch (err) {
        console.error("Gemini API Error:", err);
        throw new Error(`Gemini error: ${err instanceof Error ? err.message : String(err)}`);
    }
}

// Draft order generation — uses Ollama with a legal drafting prompt
export async function generateDraftOrder(
    sessionData: {
        caseNumber: string;
        judgeName: string;
        courtRoom: string;
        district: string;
        transcriptCount: number;
        alertCount: number;
        sessionDuration: number;
    },
    transcriptSummary: string
): Promise<LLMInferenceResult & { title: string; sections: { heading: string; content: string }[] }> {

    const today = new Date().toLocaleDateString('en-IN', {
        day: '2-digit', month: 'long', year: 'numeric',
    });

    const prompt = `You are NyayaMind, an AI judicial assistant. Draft a formal court order for an Indian District Court session.

SESSION DETAILS:
- Case: ${sessionData.caseNumber}
- Judge: ${sessionData.judgeName}
- Court: ${sessionData.courtRoom}, ${sessionData.district}
- Date: ${today}
- Transcript entries: ${sessionData.transcriptCount}
- AI Alerts detected: ${sessionData.alertCount}

TRANSCRIPT SUMMARY:
${transcriptSummary.slice(0, 2000)}

Draft a complete formal court order with sections:
1. CORAM / HEADER
2. ORDER
3. OBSERVATIONS
4. DIRECTIONS  
5. NEXT DATE / SIGNATURE

Use formal Indian court language. Be specific and legally precise.`;

    try {
        const result = await callOllama(prompt);
        const title = `Draft Order — ${sessionData.caseNumber} — ${today}`;

        // Parse into sections
        const sectionMarkers = ['CORAM', 'ORDER', 'OBSERVATIONS', 'DIRECTIONS', 'NEXT DATE', 'SIGNATURE'];
        const sections: { heading: string; content: string }[] = [];
        let remaining = result.text;

        for (const marker of sectionMarkers) {
            const idx = remaining.toUpperCase().indexOf(marker);
            if (idx !== -1) {
                const before = remaining.slice(0, idx).trim();
                if (before && sections.length > 0) {
                    sections[sections.length - 1].content = before;
                }
                remaining = remaining.slice(idx + marker.length).trim();
                sections.push({ heading: marker, content: '' });
            }
        }
        if (sections.length > 0) sections[sections.length - 1].content = remaining;

        // If parsing failed, return as single section
        if (sections.length === 0) {
            sections.push({ heading: 'COURT ORDER', content: result.text });
        }

        return { ...result, title, sections };
    } catch (err) {
        const msg = err instanceof Error ? err.message : 'LLM unavailable';
        throw new Error(`Draft generation failed: ${msg}`);
    }
}
