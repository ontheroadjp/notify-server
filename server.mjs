import { createHash, timingSafeEqual } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';

const PORT = 8080;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_REPO_LENGTH = 200;
const SLACK_TIMEOUT_MS = 5000;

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

function buildSlackMessage({ service, text, pane_url: paneUrl }) {
  const message = { text: service + '\n' + text, mrkdwn: false };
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

export function createRelay({ token, webhookUrl, timeoutMs = SLACK_TIMEOUT_MS, logDirectory }) {
  const expected = digest(token);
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
      const slack = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildSlackMessage(body)),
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
    createRelay({ token, webhookUrl: url, logDirectory: 'logs' }).listen(PORT, '0.0.0.0');
  }
}
