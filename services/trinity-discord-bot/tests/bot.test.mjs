import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import test from 'node:test';
import {
  askTrinity,
  buildConfig,
  createCommands,
  FATAL_CLOSE_CODES,
  parseIncomingMessage,
} from '../bot.mjs';

const execFileAsync = promisify(execFile);
const botPath = fileURLToPath(new URL('../bot.mjs', import.meta.url));

test('bot.mjs fails closed with exit code 2 when DISCORD_TOKEN is missing', async () => {
  const cleanEnv = { ...process.env };
  delete cleanEnv.DISCORD_TOKEN;

  let exitCode = 0;
  let stderr = '';
  try {
    await execFileAsync(process.execPath, [botPath], { env: cleanEnv });
  } catch (err) {
    exitCode = err.code;
    stderr = String(err.stderr || '');
  }

  assert.equal(exitCode, 2);
  assert.match(stderr, /Missing DISCORD_TOKEN/i);
});

test('buildConfig, createCommands, and FATAL_CLOSE_CODES expose safe defaults', () => {
  const cfg = buildConfig({});
  assert.equal(cfg.token, '');
  assert.equal(cfg.landingUrl, 'https://auru.space');
  assert.equal(cfg.ollamaModel, 'qwen2.5:1.5b');

  const commands = createCommands(cfg.landingUrl);
  assert.match(commands['!trinity'](), /https:\/\/auru\.space/);
  assert.match(commands['!help'](), /!ask/);
  assert.match(commands['!setup'](), /#announcements/);
  assert.ok(FATAL_CLOSE_CODES[4004]);
  assert.ok(FATAL_CLOSE_CODES[4014]);
});

test('parseIncomingMessage routes !ask, @mentions, commands, and ignores bot authors', () => {
  const commands = createCommands('https://auru.space');

  assert.equal(parseIncomingMessage({ author: { bot: true }, content: '!help' }, 'bot-1', commands), null);

  const cmd = parseIncomingMessage({ author: { bot: false }, content: '!help' }, 'bot-1', commands);
  assert.equal(cmd.type, 'command');
  assert.match(cmd.reply, /!trinity/);

  const ask = parseIncomingMessage({ author: { bot: false }, content: '!ask What is Trinity?' }, 'bot-1', commands);
  assert.deepEqual(ask, { type: 'ask', question: 'What is Trinity?' });

  const mention = parseIncomingMessage(
    { author: { bot: false }, content: '<@bot-1> summarize status', mentions: [{ id: 'bot-1' }] },
    'bot-1',
    commands,
  );
  assert.deepEqual(mention, { type: 'ask', question: 'summarize status' });
});

test('askTrinity returns verified Ollama output and fails honestly without fabrication on outage', async () => {
  const okAnswer = await askTrinity('Hello', {
    fetchImpl: async () => new Response(
      JSON.stringify({ message: { content: 'Verified local reply.' } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ),
  });
  assert.equal(okAnswer, 'Verified local reply.');

  const fallback = await askTrinity('Hello', {
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  assert.match(fallback, /unavailable/i);
  assert.match(fallback, /not fabricate/i);
});
