/**
 * Trinity Discord Bot — zero-dependency Discord Gateway v10 client (Node 22+).
 * - Reads DISCORD_TOKEN exclusively from process.env (fails closed with exit code 2 if absent).
 * - Never stores, prints, or persists tokens in files or logs.
 * - Handles gateway reconnect/resume with exponential backoff and exits with code 2 on fatal config codes.
 * - Answers @mention or !ask queries via local Ollama with an honest fail-closed fallback (never fabricates facts).
 */

import { pathToFileURL } from 'node:url';

export const DISCORD_API_BASE = 'https://discord.com/api/v10';
export const DEFAULT_LANDING_URL = 'https://auru.space';
export const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434/api/chat';
export const DEFAULT_OLLAMA_MODEL = 'qwen2.5:1.5b';

export function validateGatewayUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Discord returned an invalid Gateway URL.');
  }

  if (
    url.protocol !== 'wss:'
    || !/^gateway(?:-[a-z0-9]+(?:-[a-z0-9]+)*)?\.discord\.gg$/.test(url.hostname)
    || url.port
    || url.username
    || url.password
    || (url.pathname !== '' && url.pathname !== '/')
    || url.search
    || url.hash
  ) {
    throw new Error('Discord returned an invalid Gateway URL.');
  }

  return url.origin;
}

export const FATAL_CLOSE_CODES = Object.freeze({
  4004: 'Authentication failed (4004). Reset the bot token in Discord Developer Portal and re-enter it.',
  4010: 'Invalid shard configuration (4010). Check gateway shard settings.',
  4011: 'Sharding required (4011). Bot exceeds single-shard guild limit.',
  4012: 'Invalid API version (4012). Update gateway version parameter.',
  4013: 'Invalid intents (4013). Review gateway intent bitmask.',
  4014: 'Disallowed intents (4014). Enable Message Content Intent in Discord Developer Portal -> Bot -> Save Changes.',
});

export function buildConfig(env = process.env) {
  const token = typeof env?.DISCORD_TOKEN === 'string' ? env.DISCORD_TOKEN.trim() : '';
  const landingUrl = (typeof env?.TRINITY_LANDING_URL === 'string' && env.TRINITY_LANDING_URL.trim())
    ? env.TRINITY_LANDING_URL.trim()
    : DEFAULT_LANDING_URL;
  const ollamaUrl = (typeof env?.OLLAMA_URL === 'string' && env.OLLAMA_URL.trim())
    ? env.OLLAMA_URL.trim()
    : DEFAULT_OLLAMA_URL;
  const ollamaModel = (typeof env?.OLLAMA_MODEL === 'string' && env.OLLAMA_MODEL.trim())
    ? env.OLLAMA_MODEL.trim()
    : DEFAULT_OLLAMA_MODEL;

  return {
    token,
    landingUrl,
    ollamaUrl,
    ollamaModel,
    systemPrompt: `You are Trinity, an AI assistant built to deliver verified engineering, automation, and web workflows. Answer concisely, honestly, and directly. Never invent facts, prices, or execution receipts. Mention ${landingUrl} only when relevant.`,
  };
}

export function createCommands(landingUrl = DEFAULT_LANDING_URL) {
  return Object.freeze({
    '!trinity': () => `Trinity is online. Verified AI workflows and automation.\nLearn more: ${landingUrl}`,
    '!offer': () => `Trinity offer: web and online booking automation for small businesses. Request details at ${landingUrl}`,
    '!ads': () => `Follow official Trinity updates and product announcements via ${landingUrl}`,
    '!help': () => 'Commands: @Trinity <question>, !ask <question>, !trinity, !offer, !ads, !setup, !help',
    '!setup': () => 'Recommended channels: #announcements, #ads, #hustle, #results, #support.',
  });
}

export async function discordRest(path, { token, method = 'GET', body, fetchImpl = globalThis.fetch } = {}) {
  if (!token) {
    throw new Error('Missing DISCORD_TOKEN for Discord REST request.');
  }
  const res = await fetchImpl(DISCORD_API_BASE + path, {
    method,
    headers: {
      Authorization: `Bot ${token}`,
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`${method} ${path} -> HTTP ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

export async function askTrinity(
  question,
  {
    ollamaUrl = DEFAULT_OLLAMA_URL,
    ollamaModel = DEFAULT_OLLAMA_MODEL,
    systemPrompt = buildConfig({}).systemPrompt,
    timeoutMs = 120_000,
    fetchImpl = globalThis.fetch,
  } = {},
) {
  const prompt = String(question || '').trim();
  if (!prompt) {
    return 'Please include a question after !ask or @mention.';
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(ollamaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: ollamaModel,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`Ollama returned HTTP ${res.status}`);
    }
    const data = await res.json();
    const answer = data?.message?.content?.trim();
    if (!answer) {
      throw new Error('Ollama returned an empty answer.');
    }
    return answer.slice(0, 1900);
  } catch {
    return 'My local AI backend (Ollama) is currently unavailable, so I will not fabricate an answer. Please try again shortly or use !help.';
  } finally {
    clearTimeout(timer);
  }
}

export function parseIncomingMessage(message, botUserId, commands) {
  if (!message || message.author?.bot) return null;
  const text = String(message.content || '').trim();
  if (!text) return null;

  const cmd = text.split(/\s+/)[0].toLowerCase();
  const mentioned = Array.isArray(message.mentions) && message.mentions.some((u) => u?.id === botUserId);

  if (cmd === '!ask') {
    return { type: 'ask', question: text.slice(4).trim() || 'Introduce yourself briefly.' };
  }
  if (mentioned) {
    const stripped = text.replace(new RegExp(`<@!?${botUserId}>`, 'g'), '').trim();
    return { type: 'ask', question: stripped || 'Introduce yourself briefly.' };
  }
  if (Object.hasOwn(commands, cmd)) {
    return { type: 'command', reply: commands[cmd]() };
  }
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function startBot(env = process.env) {
  const config = buildConfig(env);
  if (!config.token) {
    console.error('Missing DISCORD_TOKEN environment variable. Refusing to start.');
    process.exit(2);
  }

  const commands = createCommands(config.landingUrl);
  let seq = null;
  let sessionId = null;
  let resumeUrl = null;
  let backoffMs = 1000;

  const me = await discordRest('/users/@me', { token: config.token }).catch((err) => {
    console.error('Discord rejected DISCORD_TOKEN:', err.message);
    process.exit(2);
  });
  console.log(`Authenticated as ${me.username}. Connecting to Discord Gateway...`);

  async function retryLater(err) {
    console.error('Gateway connection failed:', err.message);
    await sleep(backoffMs);
    backoffMs = Math.min(backoffMs * 2, 60_000);
    connect().catch(retryLater);
  }

  async function connect() {
    const base = validateGatewayUrl(
      resumeUrl || (await discordRest('/gateway/bot', { token: config.token })).url,
    );
    const ws = new WebSocket(`${base}/?v=10&encoding=json`);
    let heartbeat = null;
    let acked = true;

    const stopHeartbeat = () => {
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
    };

    ws.onmessage = async (ev) => {
      const payload = JSON.parse(ev.data);
      if (payload.s) seq = payload.s;

      if (payload.op === 10) {
        acked = true;
        heartbeat = setInterval(() => {
          if (!acked) {
            console.log('Heartbeat ACK missed; reconnecting...');
            ws.close(4000);
            return;
          }
          acked = false;
          ws.send(JSON.stringify({ op: 1, d: seq }));
        }, payload.d.heartbeat_interval);

        if (sessionId && seq !== null) {
          ws.send(JSON.stringify({ op: 6, d: { token: config.token, session_id: sessionId, seq } }));
        } else {
          ws.send(JSON.stringify({
            op: 2,
            d: {
              token: config.token,
              intents: (1 << 9) | (1 << 15), // GUILD_MESSAGES | MESSAGE_CONTENT
              properties: { os: process.platform, browser: 'trinity', device: 'trinity' },
              presence: { status: 'online', activities: [{ name: 'Trinity AI - @mention or !help', type: 3 }] },
            },
          }));
        }
      }

      if (payload.op === 11) acked = true;
      if (payload.op === 7) {
        console.log('Discord requested reconnect.');
        ws.close(4000);
      }
      if (payload.op === 9) {
        if (!payload.d) {
          sessionId = null;
          resumeUrl = null;
          seq = null;
        }
        ws.close(4000);
      }
      if (payload.op === 0 && payload.t === 'READY') {
        sessionId = payload.d.session_id;
        resumeUrl = payload.d.resume_gateway_url;
        backoffMs = 1000;
        console.log(`Trinity Discord bot online as ${payload.d.user.username}.`);
      }
      if (payload.op === 0 && payload.t === 'RESUMED') {
        console.log('Trinity Discord bot session resumed.');
      }
      if (payload.op === 0 && payload.t === 'MESSAGE_CREATE') {
        const parsed = parseIncomingMessage(payload.d, me.id, commands);
        if (!parsed) return;
        try {
          if (parsed.type === 'ask') {
            await discordRest(`/channels/${payload.d.channel_id}/typing`, { token: config.token, method: 'POST' }).catch(() => {});
            const answer = await askTrinity(parsed.question, config);
            await discordRest(`/channels/${payload.d.channel_id}/messages`, {
              token: config.token,
              method: 'POST',
              body: {
                content: answer,
                message_reference: { message_id: payload.d.id },
              },
            });
          } else if (parsed.type === 'command') {
            await discordRest(`/channels/${payload.d.channel_id}/messages`, {
              token: config.token,
              method: 'POST',
              body: { content: parsed.reply },
            });
          }
        } catch (err) {
          console.error('Failed to send Discord reply:', err.message);
        }
      }
    };

    ws.onclose = async (ev) => {
      stopHeartbeat();
      if (Object.hasOwn(FATAL_CLOSE_CODES, ev.code)) {
        console.error(FATAL_CLOSE_CODES[ev.code]);
        process.exit(2);
      }
      console.log(`Gateway closed (${ev.code}); reconnecting in ${Math.round(backoffMs / 1000)}s...`);
      await sleep(backoffMs);
      backoffMs = Math.min(backoffMs * 2, 60_000);
      connect().catch(retryLater);
    };

    ws.onerror = () => {
      // onclose handles reconnect and fatal error classification
    };
  }

  await connect().catch(retryLater);
}

const isMainModule = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMainModule) {
  await startBot(process.env);
}
