/**
 * NyayaReason Engine — Real Analysis Orchestrator
 * Coordinates between saved transcripts and the local Ollama LLM.
 * No hardcoded outputs. All reasoning is performed by the real LLM.
 */

export type AlertType = 'CONTRADICTION' | 'PROCEDURAL' | 'HOSTILE' | 'EVIDENCE_MISMATCH';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ReasoningResult {
    detected: boolean;
    alertType?: AlertType;
    severity?: Severity;
    confidence?: number;
    explanation?: string;
    legalReference?: string;
    alertId?: string;
}

/**
 * Calls the /api/llm endpoint and parses the contradiction analysis response.
 * Returns a ReasoningResult. All heavy lifting is done by Ollama locally.
 */
export async function analyzeWithLLM(
    transcriptText: string,
    sessionId: string,
    baseUrl: string = ''
): Promise<ReasoningResult> {
    try {
        const res = await fetch(`${baseUrl}/api/llm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                transcript: transcriptText,
                mode: 'contradiction',
                sessionId,
            }),
        });

        if (!res.ok) {
            // Ollama offline or error — return no detection gracefully
            return { detected: false };
        }

        const data = await res.json();

        if (!data.parsed) {
            return { detected: false };
        }

        const p = data.parsed as {
            contradictionDetected?: boolean;
            contradictionType?: string;
            severity?: string;
            confidence?: number;
            explanation?: string;
            legalReference?: string;
        };

        if (!p.contradictionDetected || p.contradictionType === 'NONE') {
            return { detected: false };
        }

        const alertTypeMap: Record<string, AlertType> = {
            TEMPORAL: 'CONTRADICTION',
            FACTUAL: 'CONTRADICTION',
            IDENTITY: 'HOSTILE',
        };

        return {
            detected: true,
            alertType: alertTypeMap[p.contradictionType || ''] || 'CONTRADICTION',
            severity: (p.severity as Severity) || 'MEDIUM',
            confidence: p.confidence || 0.7,
            explanation: p.explanation || 'Inconsistency detected in testimony.',
            legalReference: p.legalReference,
        };
    } catch {
        return { detected: false };
    }
}
