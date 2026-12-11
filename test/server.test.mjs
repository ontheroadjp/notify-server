import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createRelay } from '../server.mjs';

async function listen(t, server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return 'http://127.0.0.1:' + server.address().port;
}

async function fixture(t, handler, { timeoutMs, logDirectory } = {}) {
  const webhookUrl = await listen(t, createServer(handler));
  const relay = await listen(t, createRelay({ token: 'test-token', webhookUrl, timeoutMs, logDirectory }));
  return (body, authorization = 'Bearer test-token', type = 'application/json') => fetch(relay + '/notify', {
    method: 'POST',
    headers: { Authorization: authorization, 'Content-Type': type },
    body,
  });
}

const notification = JSON.stringify({ service: 'Hook', text: 'Finished' });

async function temporaryLogDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'notify-relay-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return join(directory, 'logs');
}

test('rejects bad credentials and invalid input before contacting Slack', async (t) => {
  let requests = 0;
  const send = await fixture(t, (_request, response) => {
    requests++;
    response.end('ok');
  });
  for (const [body, token, type, status] of [
    [notification, '', undefined, 401],
    [notification, 'Bearer wrong', undefined, 401],
    [notification, undefined, 'text/plain', 415],
    ['{', undefined, undefined, 400],
    ['null', undefined, undefined, 400],
    ['{"service":"Hook"}', undefined, undefined, 400],
    ['{"service":"Hook","text":" "}', undefined, undefined, 400],
    [JSON.stringify({ service: 'Hook', text: 'x'.repeat(65536) }), undefined, undefined, 413],
  ]) {
    const response = await send(body, token, type);
    assert.equal(response.status, status);
    await response.json();
  }
  assert.equal(requests, 0);
});

test('delivers the service and text and returns success after Slack accepts', async (t) => {
  let received;
  const send = await fixture(t, async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received = JSON.parse(Buffer.concat(chunks));
    response.end('ok');
  });
  const response = await send(notification);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(received, { text: 'Hook\nFinished', mrkdwn: false });
});

test('delivers a pane link alongside plain-text notification blocks', async (t) => {
  const logDirectory = await temporaryLogDirectory(t);
  let received;
  const send = await fixture(t, async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received = JSON.parse(Buffer.concat(chunks));
    response.end('ok');
  }, { logDirectory });
  const text = '<!channel> *Finished*\n' + '🙂'.repeat(1500);
  const paneUrl = 'https://dashboard.example:8443/tmux/pane/%2542';
  const response = await send(JSON.stringify({ service: 'Hook', text, pane_url: paneUrl }));
  assert.equal(response.status, 200);
  await response.json();

  assert.equal(received.text, 'Hook\n' + text);
  assert.equal(received.mrkdwn, false);
  assert.equal(received.unfurl_links, false);
  assert.equal(received.unfurl_media, false);
  const [first, second, link] = received.blocks;
  for (const block of [first, second]) {
    assert.equal(block.type, 'section');
    assert.equal(block.text.type, 'plain_text');
    assert.ok(block.text.text.length <= 3000);
  }
  assert.equal(first.text.text + second.text.text, received.text);
  assert.deepEqual(link, {
    type: 'section',
    text: { type: 'mrkdwn', text: '<' + paneUrl + '|tmux ペインを開く>', verbatim: true },
  });
  assert.equal(received.blocks.length, 3);
  const log = await readFile(join(logDirectory, 'relay.jsonl'), 'utf8');
  assert.ok(!log.includes(paneUrl));
});

test('delivers a plain notification when the optional pane URL is invalid', async (t) => {
  const received = [];
  const send = await fixture(t, async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received.push(JSON.parse(Buffer.concat(chunks)));
    response.end('ok');
  });
  const credentialUrl = new URL('https://dashboard.example/pane/%2542');
  credentialUrl.username = 'fixture-user';
  for (const paneUrl of [
    '', 42, '//dashboard.example/pane/%2542', 'https://?', 'https:///dashboard.example',
    'javascript:alert(42)',
    credentialUrl.href,
    'https://dashboard.example/pane/%2542|break',
    'https://dashboard.example/pane/%2542><!here>',
    'https://dashboard.example/pa\tne/%2542',
    'https://dashboard.example/' + 'x'.repeat(3000),
  ]) {
    const response = await send(JSON.stringify({ service: 'Hook', text: 'Finished', pane_url: paneUrl }));
    assert.equal(response.status, 200);
    await response.json();
  }
  assert.equal(received.length, 11);
  for (const payload of received) {
    assert.deepEqual(payload, { text: 'Hook\nFinished', mrkdwn: false });
  }
});

test('reports a Slack rejection without exposing the response', async (t) => {
  const send = await fixture(t, (_request, response) => {
    response.writeHead(403).end('action_prohibited');
  });
  const response = await send(notification);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: 'slack_delivery_failed' });
});

test('times out waiting for Slack', async (t) => {
  const send = await fixture(t, (_request, response) => {
    response.writeHead(200).flushHeaders();
  }, { timeoutMs: 150 });
  const response = await send(notification);
  assert.equal(response.status, 504);
  assert.deepEqual(await response.json(), { error: 'slack_timeout' });
});

test('appends one JSON line per Slack attempt with the result and no notification text', async (t) => {
  const logDirectory = await temporaryLogDirectory(t);
  const send = await fixture(t, async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const { text } = JSON.parse(Buffer.concat(chunks));
    if (text.endsWith('Timeout')) return;
    if (text.endsWith('Rejected')) response.writeHead(403);
    response.end('ok');
  }, { timeoutMs: 150, logDirectory });

  assert.equal((await send(notification, 'Bearer wrong')).status, 401);
  for (const [message, status] of [['Finished', 200], ['Rejected', 502], ['Timeout', 504]]) {
    const response = await send(JSON.stringify({ service: 'Hook\nName', text: message }));
    assert.equal(response.status, status);
    await response.json();
  }

  const log = await readFile(join(logDirectory, 'relay.jsonl'), 'utf8');
  const entries = log.trimEnd().split('\n').map((line) => {
    const { timestamp, ...entry } = JSON.parse(line);
    assert.equal(new Date(timestamp).toISOString(), timestamp);
    return entry;
  });
  assert.deepEqual(entries, [
    { service: 'Hook\nName', status: 200, result: 'delivered' },
    { service: 'Hook\nName', status: 502, result: 'slack_delivery_failed' },
    { service: 'Hook\nName', status: 504, result: 'slack_timeout' },
  ]);
});

test('a log write failure preserves the Slack delivery response', async (t) => {
  const logDirectory = await temporaryLogDirectory(t);
  await writeFile(logDirectory, '');
  const stderr = t.mock.method(console, 'error', () => {});
  let requests = 0;
  const send = await fixture(t, (_request, response) => {
    requests++;
    response.end('ok');
  }, { logDirectory });

  const response = await send(notification);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(requests, 1);
  assert.equal(stderr.mock.callCount(), 1);
});

test('logs the optional repo only when the client sends a valid one', async (t) => {
  const logDirectory = await temporaryLogDirectory(t);
  const send = await fixture(t, (_request, response) => response.end('ok'), { logDirectory });

  for (const body of [
    { service: 'Hook', text: 'Finished', repo: 'ontheroadjp/notify-server' },
    { service: 'Hook', text: 'Finished' },
  ]) {
    const response = await send(JSON.stringify(body));
    assert.equal(response.status, 200);
    await response.json();
  }

  const log = await readFile(join(logDirectory, 'relay.jsonl'), 'utf8');
  const entries = log.trimEnd().split('\n').map((line) => {
    const { timestamp, ...entry } = JSON.parse(line);
    assert.equal(new Date(timestamp).toISOString(), timestamp);
    return entry;
  });
  assert.deepEqual(entries, [
    { service: 'Hook', repo: 'ontheroadjp/notify-server', status: 200, result: 'delivered' },
    { service: 'Hook', status: 200, result: 'delivered' },
  ]);
});

test('rejects a repo that is not a non-blank string of at most 200 characters', async (t) => {
  let requests = 0;
  const send = await fixture(t, (_request, response) => {
    requests++;
    response.end('ok');
  });

  for (const repo of [42, null, ['a'], '   ', '', 'a'.repeat(201)]) {
    const response = await send(JSON.stringify({ service: 'Hook', text: 'Finished', repo }));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'invalid_notification' });
  }
  assert.equal(requests, 0);

  const accepted = await send(JSON.stringify({ service: 'Hook', text: 'Finished', repo: 'a'.repeat(200) }));
  assert.equal(accepted.status, 200);
  await accepted.json();
  assert.equal(requests, 1);
});
