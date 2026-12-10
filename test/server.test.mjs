import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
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

async function fixture(t, handler, timeoutMs) {
  const webhookUrl = await listen(t, createServer(handler));
  const relay = await listen(t, createRelay({ token: 'test-token', webhookUrl, timeoutMs }));
  return (body, authorization = 'Bearer test-token', type = 'application/json') => fetch(relay + '/notify', {
    method: 'POST',
    headers: { Authorization: authorization, 'Content-Type': type },
    body,
  });
}

const notification = JSON.stringify({ service: 'Hook', text: 'Finished' });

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
  }, 150);
  const response = await send(notification);
  assert.equal(response.status, 504);
  assert.deepEqual(await response.json(), { error: 'slack_timeout' });
});
