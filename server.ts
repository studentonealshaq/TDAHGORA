import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { buildMentorSystemInstruction, type MentorContextSnapshot } from './src/lib/promptCore.ts';
import type { MentorMode } from './src/lib/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('GEMINI_API_KEY não configurada')) {
    return {
      status: 500,
      message: 'A chave da API Gemini não está disponível ou é inválida. Verifique em Configurações > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Limite de uso da API Gemini atingido no momento. Tente novamente em instantes.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Sem permissão para acessar o modelo Gemini. Verifique a chave configurada.',
    };
  }
  return {
    status: 500,
    message: raw || 'Erro inesperado ao consultar o mentor Gemini.',
  };
}

function extractModePrefix(text: string): { mode: MentorMode | null; cleanText: string } {
  const match = text.match(/^\s*\[MODO:\s*(conselheiro|executor|confronto|reflexao)\]\s*\n?/i);
  if (!match) return { mode: null, cleanText: text };
  const rawMode = match[1].toLowerCase() as MentorMode;
  return { mode: rawMode, cleanText: text.slice(match[0].length) };
}

function formatConversationHistory(
  history: Array<{ role: 'user' | 'model'; content: string }> | undefined,
  latestMessage: string
) {
  const safeHistory = Array.isArray(history) ? history.slice(-14) : [];
  const transcript = safeHistory
    .map((m) => `${m.role === 'user' ? 'USUÁRIO' : 'MENTOR'}: ${String(m.content || '').slice(0, 3000)}`)
    .join('\n\n');
  if (!transcript) return latestMessage;
  return `Histórico recente da conversa:\n${transcript}\n\nNova mensagem do USUÁRIO:\n${latestMessage}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Streaming Mentor / Diagnosis chat via SSE
  app.post('/api/mentor/chat', async (req, res) => {
    try {
      const { message, history, context } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; content: string }>;
        context?: MentorContextSnapshot;
      };

      const trimmed = typeof message === 'string' ? message.trim() : '';
      if (!trimmed || trimmed.length > 6000) {
        res.status(400).json({ error: 'Mensagem inválida ou longa demais.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = buildMentorSystemInstruction(
        context || {
          tdahMode: 'normal',
          confrontationLevel: 'equilibrado',
          diagnosisCompleted: false,
          sessionType: 'mentor',
        }
      );

      const promptInput = formatConversationHistory(history, trimmed);

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const stream = await ai.interactions.create({
        model: MODEL_NAME,
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        stream: true,
        store: false,
      });

      let fullRaw = '';
      let modeSent = false;
      let prefixResolved = false;

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          const chunk = event.delta.text;
          fullRaw += chunk;

          if (!prefixResolved) {
            if (context?.sessionType === 'diagnostico') {
              prefixResolved = true;
              modeSent = true;
              res.write(`data: ${JSON.stringify({ type: 'mode', mode: 'reflexao' })}\n\n`);
              res.write(`data: ${JSON.stringify({ type: 'delta', text: fullRaw })}\n\n`);
            } else if (fullRaw.includes(']') || fullRaw.length > 32) {
              prefixResolved = true;
              const { mode, cleanText } = extractModePrefix(fullRaw);
              modeSent = true;
              res.write(`data: ${JSON.stringify({ type: 'mode', mode: mode || 'conselheiro' })}\n\n`);
              if (cleanText) {
                res.write(`data: ${JSON.stringify({ type: 'delta', text: cleanText })}\n\n`);
              }
            }
          } else {
            res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk })}\n\n`);
          }
        }
      }

      if (!prefixResolved && fullRaw) {
        const { mode, cleanText } = extractModePrefix(fullRaw);
        if (!modeSent) {
          res.write(`data: ${JSON.stringify({ type: 'mode', mode: mode || 'conselheiro' })}\n\n`);
        }
        if (cleanText) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text: cleanText })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
    } catch (err) {
      const { status, message } = sanitizeError(err);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
        res.end();
      } else {
        res.status(status).json({ error: message });
      }
    }
  });

  // Structured 8-part Diagnosis generation
  app.post('/api/mentor/diagnose', async (req, res) => {
    try {
      const { transcript, context } = req.body as {
        transcript?: Array<{ role: 'user' | 'model'; content: string }>;
        context?: MentorContextSnapshot;
      };

      if (!Array.isArray(transcript) || transcript.length === 0) {
        res.status(400).json({ error: 'Histórico do diagnóstico vazio.' });
        return;
      }

      const ai = getGeminiClient();
      const conversationText = transcript
        .slice(-30)
        .map((m) => `${m.role === 'user' ? 'USUÁRIO' : 'MENTOR'}: ${String(m.content || '').slice(0, 3000)}`)
        .join('\n\n');

      const systemInstruction = `${buildMentorSystemInstruction({
        ...(context || {
          tdahMode: 'normal',
          confrontationLevel: 'equilibrado',
          diagnosisCompleted: false,
        }),
        sessionType: 'mentor',
      })}

AGORA produza o DIAGNÓSTICO INICIAL ESTRUTURADO em JSON válido, em português do Brasil.
Regra absoluta: separe claramente fatos informados, hipóteses interpretativas e informações ainda desconhecidas. Nunca invente fatos não ditos pelo usuário. Seja honesto, cirúrgico e objetivo.`;

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Analise esta entrevista de diagnóstico e gere o relatório completo:\n\n${conversationText}`,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              identidadeAtual: { type: 'string' },
              principaisForcas: { type: 'array', items: { type: 'string' } },
              pontosCegos: { type: 'array', items: { type: 'string' } },
              padroesParaMudar: { type: 'array', items: { type: 'string' } },
              oqueEstaFazendoErrado: { type: 'array', items: { type: 'string' } },
              oquePrecisaAbandonar: { type: 'array', items: { type: 'string' } },
              prioridades90Dias: { type: 'array', items: { type: 'string' } },
              planoEstrategico2027: { type: 'string' },
              fatosInformados: { type: 'array', items: { type: 'string' } },
              hipoteses: { type: 'array', items: { type: 'string' } },
              informacoesDesconhecidas: { type: 'array', items: { type: 'string' } },
              memoriasSugeridas: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    content: { type: 'string' },
                    type: { type: 'string', enum: ['fato', 'hipotese', 'meta'] },
                    category: {
                      type: 'string',
                      enum: ['perfil', 'objetivo', 'principio', 'projeto', 'padrao', 'diagnostico'],
                    },
                  },
                  required: ['title', 'content', 'type', 'category'],
                },
              },
            },
            required: [
              'identidadeAtual',
              'principaisForcas',
              'pontosCegos',
              'padroesParaMudar',
              'oqueEstaFazendoErrado',
              'oquePrecisaAbandonar',
              'prioridades90Dias',
              'planoEstrategico2027',
              'fatosInformados',
              'hipoteses',
              'informacoesDesconhecidas',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'O mentor não retornou dados de diagnóstico.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({ report: parsed });
    } catch (err) {
      const { status, message } = sanitizeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Task breakdown into tiny TDAH-friendly steps
  app.post('/api/mentor/breakdown', async (req, res) => {
    try {
      const { taskTitle, tdahMode } = req.body as {
        taskTitle?: string;
        tdahMode?: string;
      };

      const title = typeof taskTitle === 'string' ? taskTitle.trim() : '';
      if (!title || title.length > 300) {
        res.status(400).json({ error: 'Título da tarefa inválido.' });
        return;
      }

      const ai = getGeminiClient();
      const stepCount = tdahMode === 'dificil' || tdahMode === 'recuperacao' ? '3' : '4 ou 5';

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Tarefa a destravar: "${title}". Modo TDAH atual: ${tdahMode || 'normal'}. Quebre em ${stepCount} microetapas físicas, curtas e ridiculamente fáceis de começar (a primeira deve levar menos de 5 minutos). Retorne apenas JSON.`,
        system_instruction:
          'Você é o modo Executor do SHAQ OS 2027, especialista em destravar execução para pessoas com TDAH. Escreva etapas curtas (máximo 12 palavras cada), verbo no imperativo, zero motivação vazia.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              steps: { type: 'array', items: { type: 'string' } },
              firstActionTip: { type: 'string' },
            },
            required: ['steps', 'firstActionTip'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Resposta vazia ao quebrar tarefa.' });
        return;
      }

      res.json(JSON.parse(raw));
    } catch (err) {
      const { status, message } = sanitizeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Review synthesis (Weekly / Monthly)
  app.post('/api/mentor/review', async (req, res) => {
    try {
      const { reviewData, context } = req.body as {
        reviewData?: Record<string, unknown>;
        context?: MentorContextSnapshot;
      };

      if (!reviewData) {
        res.status(400).json({ error: 'Dados da revisão ausentes.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = `${buildMentorSystemInstruction({
        ...(context || {
          tdahMode: 'normal',
          confrontationLevel: 'equilibrado',
          diagnosisCompleted: false,
        }),
        sessionType: 'mentor',
      })}

Analise os dados reais desta revisão sem culpa, sem métricas falsas e com honestidade estratégica. Retorne JSON com síntese objetiva, padrões detectados e até 3 prioridades recomendadas para o próximo ciclo.`;

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Dados da revisão:\n${JSON.stringify(reviewData, null, 2)}`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              synthesis: { type: 'string' },
              patternsDetected: { type: 'string' },
              recommendedPriorities: { type: 'array', items: { type: 'string' } },
            },
            required: ['synthesis', 'patternsDetected', 'recommendedPriorities'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Não foi possível gerar síntese da revisão.' });
        return;
      }

      res.json(JSON.parse(raw));
    } catch (err) {
      const { status, message } = sanitizeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Quick next recommended action
  app.post('/api/mentor/next-action', async (req, res) => {
    try {
      const { context } = req.body as { context?: MentorContextSnapshot };
      const ai = getGeminiClient();

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input:
          'Com base no plano de hoje, modo TDAH e hábitos atuais, sugira UMA única próxima ação física concreta (1 frase curta, direta, sem rodeios) que eu possa começar nos próximos 5 minutos.',
        system_instruction: buildMentorSystemInstruction({
          ...(context || {
            tdahMode: 'normal',
            confrontationLevel: 'equilibrado',
            diagnosisCompleted: false,
          }),
          sessionType: 'mentor',
        }),
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const text = interaction.output_text?.trim() || '';
      const { cleanText } = extractModePrefix(text);
      res.json({ action: cleanText.trim() });
    } catch (err) {
      const { status, message } = sanitizeError(err);
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware vs static production serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SHAQ OS 2027 rodando em http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
