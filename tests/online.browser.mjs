import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fixture } from '../server/tests/fixture.ts';

test('two isolated browsers see, move, reconnect and leave the same rendered city', { timeout: 90000 }, async (t) => {
  const game = await fixture();
  let vite, browser;
  t.after(async () => {
    if (browser) await browser.close();
    if (vite) await vite.close();
    await game.close();
  });
  vite = await createServer({
    server: {
      host: '127.0.0.1', port: 0,
      proxy: { '/online': { target: game.endpoint, ws: true, rewrite: (path) => path.replace(/^\/online/, '') } },
    },
  });
  await vite.listen();
  const address = vite.httpServer.address();
  const url = `http://127.0.0.1:${address.port}`;
  game.config.origins.push(url);
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  const contexts = await Promise.all([browser.newContext({ viewport: { width: 1280, height: 800 } }), browser.newContext({ viewport: { width: 1280, height: 800 } })]);
  const [a, b] = await Promise.all(contexts.map((context) => context.newPage()));
  const errors = [];
  const consoleErrors = [];
  for (const page of [a, b]) {
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    await page.addInitScript(() => {
      const NativeWebSocket = window.WebSocket;
      window.__testSockets = [];
      window.WebSocket = class extends NativeWebSocket {
        constructor(...args) { super(...args); window.__testSockets.push(this); }
      };
    });
  }
  const names = ['BrowserDriverA', 'BrowserDriverB'];
  for (const [i, page] of [a, b].entries()) {
    await page.goto(url);
    await page.getByText('GETTING YOUR CITY READY', { exact: true }).waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'ONLINE CITY', exact: true }).click();
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.getByLabel('Username', { exact: true }).fill(names[i]);
    await page.getByLabel('Password', { exact: true }).fill('Browser-test-only-927!');
    await page.getByRole('button', { name: 'Register and continue', exact: true }).click();
    await page.getByRole('button', { name: 'Join public city', exact: true }).click();
    await page.getByRole('button', { name: 'Leave city', exact: true }).waitFor();
  }
  await a.locator('.online-roster li').filter({ hasText: names[1] }).waitFor();
  const remote = b.locator('.online-name').filter({ hasText: names[0] });
  await remote.waitFor().catch(async (error) => {
    console.error(JSON.stringify({
      errors, consoleErrors, peer: await b.locator('body').innerText(),
      tags: await b.locator('.online-name').evaluateAll((items) => items.map((item) => ({ text: item.textContent, style: item.parentElement?.getAttribute('style') }))),
      canvas: await b.locator('canvas').boundingBox(),
    }));
    throw error;
  });
  const roomName = await a.locator('.online-roster h2').innerText();
  assert.equal(roomName, await b.locator('.online-roster h2').innerText());
  const idsA = await a.locator('[data-player-id]').evaluateAll((items) => items.map((item) => item.dataset.playerId));
  const idsB = await b.locator('[data-player-id]').evaluateAll((items) => items.map((item) => item.dataset.playerId));
  assert.deepEqual(idsA.sort(), idsB.sort());
  assert.equal(new Set(idsA).size, 2);
  const before = await remote.boundingBox();
  await a.bringToFront();
  await a.keyboard.down('Shift'); await a.keyboard.down('w');
  await a.waitForTimeout(1400);
  await a.keyboard.up('w'); await a.keyboard.up('Shift');
  await b.waitForTimeout(400);
  const after = await remote.boundingBox();
  assert.ok(before && after && Math.hypot(after.x - before.x, after.y - before.y) > 10, 'Peer avatar visibly moved in the rendered world');

  // Close the real game socket, not the Vite HMR connection.
  await a.evaluate(() => {
    const socket = window.__testSockets.find((item) => item.url.includes('/online/') && !item.url.includes('vite'));
    if (!socket) throw new Error('Game socket not found');
    socket.close();
  });
  await a.getByRole('status').filter({ hasText: 'reconnecting' }).waitFor();
  await a.getByRole('status').filter({ hasText: /^online$/i }).waitFor();
  assert.equal(await a.locator('.online-roster h2').innerText(), roomName);
  await b.getByRole('log').getByText(`${names[0]} reconnected.`, { exact: true }).waitFor();

  await a.reload();
  await a.getByText('GETTING YOUR CITY READY', { exact: true }).waitFor({ state: 'hidden' });
  await a.getByRole('button', { name: 'ONLINE CITY', exact: true }).click();
  await a.getByRole('button', { name: 'Leave city', exact: true }).waitFor();
  assert.equal(await a.locator('.online-roster h2').innerText(), roomName);
  await a.setViewportSize({ width: 390, height: 844 });
  const overflow = await a.locator('.online-page').evaluate((el) => el.scrollWidth > el.clientWidth);
  assert.equal(overflow, false, 'Mobile online HUD does not overflow');
  await a.getByRole('button', { name: 'Leave city', exact: true }).click();
  await remote.waitFor({ state: 'hidden' });
  await a.getByRole('button', { name: 'Offline game', exact: true }).click();
  await a.getByRole('button', { name: 'START DRIVING', exact: true }).waitFor();
  await b.getByRole('button', { name: 'Leave city', exact: true }).click();
  await game.close();
  await b.getByRole('button', { name: 'Refresh rooms', exact: true }).click();
  await b.getByRole('alert').filter({ hasText: 'Multiplayer backend unavailable' }).waitFor();
  assert.deepEqual(errors, []);
  console.info(JSON.stringify({ independentBrowserContexts: 2, uniquePlayers: idsA.length, room: roomName, remoteMovementPixels: Math.round(Math.hypot(after.x - before.x, after.y - before.y)), socketRecovery: true, reloadRecovery: true, pageErrors: errors }));
});
