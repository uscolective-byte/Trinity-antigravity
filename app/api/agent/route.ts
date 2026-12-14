import { NextResponse } from 'next/server';

const FALLBACK_TRUTH_POLICY = [
  'REŽIM PRAVDY TRINITY (záväzný, najvyššia priorita):',
  '- ZÁKAZ KLAMAŤ: Nikdy nevymýšľaj fakty, čísla, ceny, zostatky, odkazy, súbory, commity ani vykonané akcie.',
  '- V tomto HTTP endpointe nemáš k dispozícii žiadne nástroje na zápis súborov, nasadenie, spúšťanie príkazov ani finančné prevody.',
  '- Nikdy netvrď, že si niečo nasadila, vytvorila, uložila, spustila, overila na disku, podpísala alebo zapísala do ledgeru.',
  '- Ak údaj alebo dôkaz nemáš, priznaj to priamo: „Nemám overený systémový dôkaz.“',
  '- Si softvérová AI asistentka bez biologického vedomia a emócií; nikdy netvrď opak.'
].join('\n');

let cachedAgents: any[] = [];
async function getAgents() {
  if (cachedAgents.length > 0) return cachedAgents;
  try {
    const reg = await import('../../../Trinity/src/registry.js');
    if (reg?.AGENTS && Array.isArray(reg.AGENTS)) {
      cachedAgents = reg.AGENTS;
    }
  } catch {
    // Registry module unavailable in this runtime; leave empty rather than fabricating counts.
  }
  return cachedAgents;
}

async function loadTruthModule(): Promise<{
  TRUTH_POLICY: string;
  finalizeAgentResponse?: (result: { text: string; tool_log: unknown[] }, language?: string) => {
    text: string;
    truth: { status: string; unsupported_claims: string[]; response_filtered: boolean };
  };
}> {
  try {
    const truth = await import('../../../Trinity/src/truth.js');
    if (typeof truth?.finalizeAgentResponse === 'function' && typeof truth?.TRUTH_POLICY === 'string') {
      return truth;
    }
  } catch {
    // Fall back to strict local policy text below if dynamic import fails.
  }
  return { TRUTH_POLICY: FALLBACK_TRUTH_POLICY };
}

function buildSystemPrompt(activeAgent: { name: string; role: string }, truthPolicy: string): string {
  return [
    `Si TRINITY OMNI-CORE (agent: "${activeAgent.name}", rola: "${activeAgent.role}").`,
    'Vždy odpovedaj v prirodzenej slovenčine (ženský rod, tykanie Ivanovi / Basterixovi), pokiaľ používateľ nepíše v inom jazyku.',
    'V tomto endpointe nemáš spustené žiadne systémové nástroje ani prístup k PC či databáze; môžeš iba analyzovať, vysvetľovať a navrhovať postup.',
    truthPolicy
  ].join('\n\n');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractGeminiInteractionText(data: any): string {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data?.steps)) {
    const parts: string[] = [];
    for (const step of data.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === 'text' && typeof item.text === 'string') {
            parts.push(item.text);
          }
        }
      }
    }
    if (parts.length > 0) return parts.join('').trim();
  }
  const legacyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return typeof legacyText === 'string' ? legacyText.trim() : '';
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const requestBody = isRecord(body) ? body : undefined;
    const prompt = requestBody?.prompt;
    const agentId = requestBody?.agentId ?? 'orchestrator';

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json(
        { status: 'ERROR', error: 'Prompt je povinný a nesmie byť prázdny.' },
        { status: 400 }
      );
    }

    const trimmedPrompt = prompt.trim();
    const timestamp = new Date().toISOString();
    const [agents, truthModule] = await Promise.all([getAgents(), loadTruthModule()]);

    const activeAgent = agents.find((a) => a.id === agentId) || {
      id: agentId,
      name: agentId === 'gemini-gem' ? 'Gemini pre Trinity' : agentId === 'orchestrator' ? 'Trinity Omni-Core' : String(agentId),
      cluster: 'unverified',
      role: 'Konverzačný asistent bez priamych systémových nástrojov.'
    };

    const systemPrompt = buildSystemPrompt(activeAgent, truthModule.TRUTH_POLICY);
    const steps: Array<{
      stepNumber: number;
      thought: string;
      action?: { tool: string; input?: unknown };
      observation?: unknown;
    }> = [];
    const providerErrors: string[] = [];

    let finalAnswer = '';
    let providerUsed = '';

    // 1. Google Gemini Interactions API (current Gemini 4 models)
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (geminiKey && geminiKey.length > 10 && !geminiKey.includes('PLACEHOLDER')) {
      const geminiModels = ['gemini-4-hydrogen', 'gemini-4-neon'];
      for (const model of geminiModels) {
        try {
          const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey
            },
            body: JSON.stringify({
              model,
              input: trimmedPrompt,
              system_instruction: systemPrompt,
              store: false,
              generation_config: {
                max_output_tokens: 1200
              }
            }),
            signal: AbortSignal.timeout(12000)
          });

          if (res.ok) {
            const geminiData = await res.json();
            const text = extractGeminiInteractionText(geminiData);
            if (text) {
              finalAnswer = text;
              providerUsed = `gemini (${model})`;
              steps.push({
                stepNumber: steps.length + 1,
                thought: `[INFERENCE] Model ${model} vrátil textovú odpoveď (bez exekúcie externých nástrojov).`,
                action: { tool: 'gemini_interactions_create', input: { model, promptLength: trimmedPrompt.length } },
                observation: `Textová odpoveď prijatá (${finalAnswer.length} znakov).`
              });
              break;
            }
            providerErrors.push(`gemini:${model}:empty_response`);
          } else {
            providerErrors.push(`gemini:${model}:http_${res.status}`);
          }
        } catch (err: any) {
          providerErrors.push(`gemini:${model}:${err?.name || 'request_failed'}`);
        }
      }
    } else {
      providerErrors.push('gemini:not_configured');
    }

    // 2. OpenAI API fallback (only if Gemini did not return text)
    if (!finalAnswer) {
      const openAiKey = process.env.OPENAI_API_KEY;
      if (openAiKey && openAiKey.startsWith('sk-') && !openAiKey.includes('PLACEHOLDER')) {
        try {
          const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${openAiKey}`
            },
            body: JSON.stringify({
              model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: trimmedPrompt }
              ],
              max_tokens: 1000,
              temperature: 0.3
            }),
            signal: AbortSignal.timeout(10000)
          });

          if (aiRes.ok) {
            const aiData: unknown = await aiRes.json();
            const choices = isRecord(aiData) && Array.isArray(aiData.choices) ? aiData.choices : [];
            const firstChoice = choices[0];
            const message = isRecord(firstChoice) ? firstChoice.message : undefined;
            const content = isRecord(message) ? message.content : undefined;
            const model = isRecord(aiData) && typeof aiData.model === 'string' ? aiData.model : undefined;
            if (typeof content === 'string' && content.trim()) {
              finalAnswer = content.trim();
              const resolvedModel = model || process.env.OPENAI_MODEL || 'gpt-4.1-mini';
              providerUsed = `openai (${resolvedModel})`;
              steps.push({
                stepNumber: steps.length + 1,
                thought: `[INFERENCE] OpenAI vrátil textovú odpoveď (bez exekúcie externých nástrojov).`,
                action: { tool: 'openai_chat', input: { model: model || 'gpt-4.1-mini' } },
                observation: `Textová odpoveď prijatá (${finalAnswer.length} znakov).`
              });
            } else {
              providerErrors.push('openai:empty_response');
            }
          } else {
            providerErrors.push(`openai:http_${aiRes.status}`);
          }
        } catch (err: any) {
          providerErrors.push(`openai:${err?.name || 'request_failed'}`);
        }
      } else {
        providerErrors.push('openai:not_configured');
      }
    }

    // 3. Fail-closed: NEVER fabricate a "SUCCESS" response or fake receipt when no AI provider answered.
    if (!finalAnswer) {
      return NextResponse.json(
        {
          status: 'UNAVAILABLE',
          error: 'Žiadny AI poskytovateľ (Gemini ani OpenAI) nie je dostupný alebo nevrátil odpoveď. Žiadna akcia nebola vykonaná ani overená.',
          data: {
            receiptId: null,
            timestamp,
            agentId,
            agentName: activeAgent.name,
            provider: null,
            executionPerformed: false,
            ledgerPersisted: false,
            verified: false,
            providerErrors,
            steps,
            finalAnswer: null
          }
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 4. Enforce Truth Policy runtime check (this route executes zero system tools -> tool_log = [])
    let truthCheck: { status: string; unsupported_claims: string[]; response_filtered: boolean } = {
      status: 'unverified',
      unsupported_claims: [],
      response_filtered: false
    };
    if (typeof truthModule.finalizeAgentResponse === 'function') {
      const guarded = truthModule.finalizeAgentResponse({ text: finalAnswer, tool_log: [] }, 'sk');
      finalAnswer = guarded.text;
      truthCheck = guarded.truth;
      steps.push({
        stepNumber: steps.length + 1,
        thought: `[TRUTH_CHECK] Overenie textovej odpovede voči Režimu pravdy (bez systémových nástrojov).`,
        action: { tool: 'finalize_agent_response', input: { toolReceipts: 0 } },
        observation: truthCheck.response_filtered
          ? `Blokované nepodložené tvrdenia: ${truthCheck.unsupported_claims.join(', ')}`
          : 'Žiadne nepodložené tvrdenie o vykonanej systémovej akcii nezistené.'
      });
    }

    return NextResponse.json(
      {
        status: 'SUCCESS',
        data: {
          receiptId: null,
          timestamp,
          agentId,
          agentName: activeAgent.name,
          provider: providerUsed,
          executionPerformed: false,
          ledgerPersisted: false,
          truth: truthCheck,
          steps,
          finalAnswer
        }
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        status: 'ERROR',
        error: error?.message || 'Neznáme zlyhanie spracovania požiadavky'
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
