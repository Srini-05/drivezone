import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

test('animated residents render, walk, cross, pause and respect quality budgets in the actual game', { timeout: 100000 }, async (t) => {
  let browser, vite;
  t.after(async () => { if (browser) await browser.close(); if (vite) await vite.close(); });
  vite = await createServer({ server: { host: '127.0.0.1', port: 0 } });
  await vite.listen();
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chromium' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // The existing app has no favicon; full Chrome requests one independently of game assets.
    if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico')) errors.push(message.text());
  });
  await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}`);
  await page.getByText('GETTING YOUR CITY READY', { exact: true }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'START DRIVING', exact: true }).click();
  // Read Fiber's existing store, using the same resolved module as the application.
  await page.evaluate(async () => {
    const source = await (await fetch('/src/game/engine/GameScene.jsx')).text();
    const url = source.match(/from "([^"]+@react-three_fiber[^"]+)"/)[1];
    const { _roots } = await import(url);
    window.pedestrianTestStore = _roots.get(document.querySelector('canvas')).store;
  });
  const residents = () => page.evaluate(() => {
    const group = window.pedestrianTestStore.getState().scene.getObjectByName('pedestrians');
    return group.children.filter((p) => p.visible).map((p) => {
      let skin;
      p.traverse((object) => { if (object.isSkinnedMesh) skin = object; });
      return {
        id: p.name, position: p.position.toArray(), ...p.userData,
        bones: skin.skeleton.bones.flatMap((bone) => bone.quaternion.toArray()),
      };
    });
  });
  await page.waitForFunction(() => window.pedestrianTestStore.getState().scene.getObjectByName('pedestrians').children.some((p) => p.userData.animation === 'Walk'));
  const before = await residents();
  assert.equal(new Set(before.map((p) => p.variant)).size, 4);
  assert.ok(before.length > 3 && before.length <= 24);
  await page.waitForFunction((previous) => {
    const group = window.pedestrianTestStore.getState().scene.getObjectByName('pedestrians');
    return group.children.some((person) => {
      const old = previous.find((p) => p.id === person.name);
      if (!person.visible || !old || Math.hypot(person.position.x - old.position[0], person.position.z - old.position[2]) <= 0.2) return false;
      let skin;
      person.traverse((object) => { if (object.isSkinnedMesh) skin = object; });
      return JSON.stringify(skin.skeleton.bones.flatMap((bone) => bone.quaternion.toArray())) !== JSON.stringify(old.bones);
    });
  }, before);
  const after = await residents();
  assert.ok(after.some((p) => {
    const old = before.find((item) => item.id === p.id);
    return old && Math.hypot(p.position[0] - old.position[0], p.position[2] - old.position[2]) > 0.2 &&
      JSON.stringify(old.bones) !== JSON.stringify(p.bones);
  }), 'A rendered skinned character moves and animates, not just its logical record');

  const performance = await page.evaluate(async () => {
    const frames = [];
    await new Promise((resolve) => {
      let last;
      function frame(now) {
        if (last !== undefined) frames.push(now - last);
        last = now;
        if (frames.length < 180) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
    const state = window.pedestrianTestStore.getState(), gl = state.gl.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      fps: 1000 / (frames.reduce((a, b) => a + b, 0) / frames.length),
      p95ms: [...frames].sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
      rendered: state.scene.getObjectByName('pedestrians').userData.rendered,
      calls: state.gl.info.render.calls, triangles: state.gl.info.render.triangles,
      gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unavailable',
    };
  });
  t.diagnostic(`1280x800 high-quality stationary city: ${JSON.stringify(performance)}`);
  assert.ok(performance.fps >= 30, `Below 30 FPS: ${performance.fps.toFixed(1)}`);
  await page.waitForFunction(() => window.pedestrianTestStore.getState().scene.getObjectByName('pedestrians').userData.crossings > 0, null, { timeout: 65000 });
  await page.getByRole('button', { name: 'Pause game', exact: true }).click();
  const paused = await residents();
  await page.waitForTimeout(400);
  assert.deepEqual(await residents(), paused);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.locator('#quality').selectOption('low');
  await page.getByRole('button', { name: 'Back to the road', exact: true }).click();
  await page.getByRole('button', { name: 'Resume drive', exact: true }).click();
  await page.waitForFunction(() => window.pedestrianTestStore.getState().scene.getObjectByName('pedestrians').userData.rendered <= 12);
  assert.ok((await residents()).length >= 4);
  await page.keyboard.down('w');
  await page.waitForTimeout(700);
  await page.keyboard.up('w');
  assert.ok(Number(await page.getByTestId('speed').textContent()) > 5, 'Driving still responds with pedestrians active');
  await page.getByRole('button', { name: 'Restart drive', exact: true }).click();
  await page.waitForFunction(() => window.pedestrianTestStore.getState().scene.getObjectByName('pedestrians').userData.crossings === 0);
  assert.deepEqual(errors, []);
  const failedPage = await browser.newPage();
  await failedPage.route('**/models/pedestrians/0.glb', (route) => route.abort());
  await failedPage.goto(`http://127.0.0.1:${vite.httpServer.address().port}`);
  await failedPage.getByRole('alert').filter({ hasText: '0.glb' }).waitFor();
  assert.ok(await failedPage.getByRole('button', { name: 'Reload game', exact: true }).isVisible());
});
