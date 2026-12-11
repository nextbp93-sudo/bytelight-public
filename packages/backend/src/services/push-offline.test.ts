import assert from 'node:assert/strict';
import test from 'node:test';
import { WebSocket } from 'ws';
import { PushService } from './push.js';
import { registry, type ExtendedWebSocket } from './registry.js';

function fakeSocket(tabVisible: boolean): ExtendedWebSocket {
  return {
    readyState: WebSocket.OPEN,
    tabVisible,
  } as ExtendedWebSocket;
}

test('sendIfOffline pushes when the only web client is hidden', async () => {
  const socket = fakeSocket(false);
  registry.add('user', socket);
  const service = new PushService();
  let sends = 0;
  service.sendPush = async () => { sends += 1; };

  try {
    await service.sendIfOffline({ title: 'Ash', body: 'Found again.' });
    assert.equal(sends, 1);
  } finally {
    registry.remove('user', socket);
  }
});

test('sendIfOffline stays quiet while a web client is visible', async () => {
  const socket = fakeSocket(true);
  registry.add('user', socket);
  const service = new PushService();
  let sends = 0;
  service.sendPush = async () => { sends += 1; };

  try {
    await service.sendIfOffline({ title: 'Ash', body: 'Found again.' });
    assert.equal(sends, 0);
  } finally {
    registry.remove('user', socket);
  }
});

test('autonomous companion messages push even while a web client looks visible', async () => {
  const socket = fakeSocket(true);
  registry.add('user', socket);
  const service = new PushService();
  let sends = 0;
  service.sendPush = async () => { sends += 1; };

  try {
    await service.sendCompanionMessage(
      { title: 'Ash', body: 'A note left while you were away.' },
      true,
    );
    assert.equal(sends, 1);
  } finally {
    registry.remove('user', socket);
  }
});

test('interactive companion replies stay quiet while a web client is visible', async () => {
  const socket = fakeSocket(true);
  registry.add('user', socket);
  const service = new PushService();
  let sends = 0;
  service.sendPush = async () => { sends += 1; };

  try {
    await service.sendCompanionMessage(
      { title: 'Ash', body: 'Reply in the room.' },
      false,
    );
    assert.equal(sends, 0);
  } finally {
    registry.remove('user', socket);
  }
});
