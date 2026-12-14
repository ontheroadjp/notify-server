import { createHash, timingSafeEqual } from 'node:crypto';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';

const PORT = 8080;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_REPO_LENGTH = 200;
const SLACK_TIMEOUT_MS = 5000;
const THREADS_FILE = 'threads.json';
const THREAD_TS_PATTERN = /^\d+\.\d+$/;

function digest(value) {
  return createHash('sha256').update(value).digest();
}

function respond(response, status, error) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(error ? { error } : { ok: true }));
}

function isValidRepo(value) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_REPO_LENGTH;
}

export function parseThreadTs(value) {
  if (typeof value !== 'string') return null;
  if (THREAD_TS_PATTERN.test(value)) return value;

  const url = URL.parse(value);
  if (!url || url.protocol !== 'https:' || url.username || url.password) return null;
  if (url.hostname !== 'slack.com' && !url.hostname.endsWith('.slack.com')) return null;

  const match = url.pathname.match(/^\/archives\/[A-Za-z0-9]+\/p(\d{7,})$/);
  if (!match) return null;

  const queryThreadTs = url.searchParams.get('thread_ts');
  if (queryThreadTs !== null) {
    return THREAD_TS_PATTERN.test(queryThreadTs) ? queryThreadTs : null;
  }

  const digits = match[1];
  return digits.slice(0, -6) + '.' + digits.slice(-6);
}

export async function loadThreads(filePath = THREADS_FILE) {
  let raw;
  try {
    raw = await readFile(filePath, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return new Map();
    throw error;
  }

  const parsed = JSON.parse(raw);
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('threads configuration must be a JSON object');
  }

  const threads = new Map();
  for (const [repo, value] of Object.entries(parsed)) {
    if (!isValidRepo(repo)) {
      throw new Error('threads configuration contains an invalid repo key');
    }
    const threadTs = parseThreadTs(value);
    if (!threadTs) {
      throw new Error(`threads configuration contains an invalid thread_ts for repo "${repo}"`);
    }
    threads.set(repo, threadTs);
  }
  return threads;
}

function buildSlackMessage({ service, text, pane_url: paneUrl }, threadTs) {
  const message = { text: service + '\n' + text, mrkdwn: false };
  if (threadTs) message.thread_ts = threadTs;
  if (typeof paneUrl !== 'string' || !/^https?:\/\/[^/]/i.test(paneUrl)
      || /[\p{Cc}\s<>|\\]/u.test(paneUrl)) {
    return message;
  }

  const url = URL.parse(paneUrl);
  if (!url || url.username || url.password) return message;

  const link = '<' + url.href.replaceAll('&', '&amp;') + '|tmux ペインを開く>';
  if (link.length > 3000) return message;

  // Keep each section within Slack's 3,000-character limit without splitting surrogate pairs.
  const sections = message.text.match(/.{1,1500}/gsu).map((part) => ({
    type: 'section',
    text: { type: 'plain_text', text: part },
  }));
  return {
    ...message,
    blocks: [...sections, {
      type: 'section',
      text: { type: 'mrkdwn', text: link, verbatim: true },
    }],
    unfurl_links: false,
    unfurl_media: false,
  };
}

async function readJson(request, response) {
  const chunks = [];
  let size = 0;

  // Keep the socket available long enough to send the size error.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      response.setHeader('Connection', 'close');
      respond(response, 413, 'body_too_large');
      return;
    }
    chunks.push(chunk);
  }

  try {
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (typeof body?.service === 'string' && body.service.trim()
        && typeof body.text === 'string' && body.text.trim()
        && (body.repo === undefined || isValidRepo(body.repo))) {
      return body;
    }
  } catch {
    // Malformed JSON and invalid UTF-8 share the same client error.
  }
  respond(response, 400, 'invalid_notification');
}

async function logRelayResult(directory, { service, repo }, status, result) {
  const entry = { timestamp: new Date().toISOString(), service, repo, status, result };
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await appendFile(join(directory, 'relay.jsonl'), JSON.stringify(entry) + '\n', { mode: 0o600 });
  } catch (error) {
    console.error('Could not write relay log:', error.code ?? 'unknown_error');
  }
}

export function createRelay({ token, webhookUrl, timeoutMs = SLACK_TIMEOUT_MS, logDirectory, threads }) {
  const expected = digest(token);
  const threadMap = threads instanceof Map ? threads : new Map(Object.entries(threads ?? {}));
  return createServer(async (request, response) => {
    if (request.url !== '/notify') return respond(response, 404, 'not_found');
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return respond(response, 405, 'method_not_allowed');
    }

    const authorization = request.headers.authorization?.match(/^Bearer ([^\s]+)$/i);
    if (!authorization || !timingSafeEqual(digest(authorization[1]), expected)) {
      response.setHeader('WWW-Authenticate', 'Bearer');
      return respond(response, 401, 'unauthorized');
    }

    const mediaType = request.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if (mediaType !== 'application/json') return respond(response, 415, 'unsupported_media_type');

    let body;
    try {
      body = await readJson(request, response);
    } catch {
      if (!response.destroyed) respond(response, 400, 'invalid_notification');
      return;
    }
    if (!body) return;

    const signal = AbortSignal.timeout(timeoutMs);
    let error = 'slack_delivery_failed';
    try {
      const threadTs = typeof body.repo === 'string' ? threadMap.get(body.repo) : undefined;
      const slack = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSlackMessage(body, threadTs)),
        redirect: 'error',
        signal,
      });
      if (!slack.ok) {
        await slack.body?.cancel();
      } else if ((await slack.text()).trim() === 'ok') {
        error = undefined;
      }
    } catch {
      if (signal.aborted) error = 'slack_timeout';
    }
    const status = error === undefined ? 200 : error === 'slack_timeout' ? 504 : 502;
    if (logDirectory) await logRelayResult(logDirectory, body, status, error ?? 'delivered');
    respond(response, status, error);
  });
}

if (import.meta.main) {
  const { NOTIFY_TOKEN: token, SLACK_WEBHOOK_URL: webhookUrl } = process.env;
  const url = webhookUrl && URL.canParse(webhookUrl) ? new URL(webhookUrl) : null;
  if (!token || /\s/.test(token) || url?.origin !== 'https://hooks.slack.com'
      || url.username || url.password || !/^\/services\/[^/]+\/[^/]+\/[^/]+$/.test(url.pathname)
      || url.search || url.hash) {
    console.error('Set NOTIFY_TOKEN and a valid SLACK_WEBHOOK_URL.');
    process.exitCode = 1;
  } else {
    try {
      const threads = await loadThreads(THREADS_FILE);
      createRelay({ token, webhookUrl: url, logDirectory: 'logs', threads }).listen(PORT, '0.0.0.0');
    } catch (error) {
      console.error('Could not load threads configuration:', error.message);
      process.exitCode = 1;
    }
  }
}
