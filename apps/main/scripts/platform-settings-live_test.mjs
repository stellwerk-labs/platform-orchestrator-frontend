import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, test } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import svgr from 'vite-plugin-svgr';

const expect = test.expect;
const app = fileURLToPath(new URL('..', import.meta.url));
if (process.argv[2] === '--build') {
  await build({
    configFile: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    root: app,
    plugins: [react(), svgr()],
    resolve: { tsconfigPaths: true },
    build: {
      outDir: process.argv[3],
      emptyOutDir: false,
      lib: {
        entry: path.join(app, 'scripts/platform-settings-browser.tsx'),
        formats: ['es'],
        fileName: () => 'settings-app.js',
      },
    },
  });
} else {
  const url = process.env.PLATFORM_SETTINGS_BROWSER_URL;
  assert.ok(url, 'Run against the real IAM/Data Plane qualification fixture');
  const browser = await chromium.launch();
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    const openTab = (name) => page.getByRole('tab', { name, exact: true }).click();
    const deployments = `${url}/platform-settings/deployments`;
    const maintenanceStatus = `${url}/platform-settings/maintenance-status`;
    const actions = {
      drain: ['Drain accepted work', 'Drain accepted work?'],
      pause: ['Pause progression', 'Pause progression?'],
      off: ['Resume deployments', 'Accept new deployments again?'],
    };
    const action = (level) => page.getByRole('button', { name: actions[level][0], exact: true });
    const dialog = (level) => page.getByRole('dialog', { name: actions[level][1] });
    const confirmation = (level) =>
      dialog(level).getByRole('button', { name: actions[level][0], exact: true });
    const changeMaintenance = async (level) => {
      await action(level).click();
      const saving = page.waitForResponse(
        (candidate) => candidate.url() === deployments && candidate.request().method() === 'PUT',
      );
      await confirmation(level).click();
      const response = await saving;
      assert.equal(response.status(), 200);
      assert.deepEqual(response.request().postDataJSON(), { maintenance: level });
      await expect(dialog(level)).toBeHidden({ timeout: 15000 });
      return (await response.json()).revision;
    };
    const assertReadiness = async (maintenance, revision, state) => {
      const response = await context.request.get(maintenanceStatus);
      assert.equal(response.status(), 200);
      const status = await response.json();
      assert.equal(status.maintenance, maintenance);
      assert.equal(status.revision, revision);
      assert.equal(status.state, state);
    };
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400)
        process.stderr.write(`HTTP ${response.status()} ${new URL(response.url()).pathname}\n`);
    });
    const settingsRequests = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/platform-settings/'))
        settingsRequests.push(request.url());
    });
    await page.goto(`${url}/fixture/session?role=none`);
    await expect(page.getByText('Administration is restricted', { exact: true })).toBeVisible();
    assert.equal(settingsRequests.length, 0, 'a denied user fetched installation settings');
    await page.goto(`${url}/fixture/session?role=reader`);
    await expect(page.getByRole('heading', { name: 'Maintenance', exact: true })).toBeVisible();
    await expect(action('pause')).toBeDisabled();
    await openTab('Sessions');
    await expect(page.getByLabel('Console inactivity timeout')).toBeDisabled();
    const forbidden = await context.request.put(deployments, {
      headers: { Origin: url, 'If-Match': '"1"' },
      data: { maintenance: 'pause' },
    });
    assert.equal(forbidden.status(), 403);
    process.stdout.write('PASS real IAM platform read/write separation and denied GUI gate\n');

    await page.goto(`${url}/fixture/session?role=writer`);
    await expect(page.getByRole('heading', { name: 'Administration', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Plugin Manager', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Maintenance', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await openTab('Sessions');
    await expect(page.getByLabel('Console inactivity timeout')).toBeEnabled();
    await page.getByLabel('Console inactivity timeout').fill('30m');
    await page.getByLabel('CLI user-token lifetime').fill('4h');
    await page.getByRole('button', { name: 'Save session settings' }).click();
    await page.getByRole('button', { name: 'Apply settings', exact: true }).click();
    await expect(page.getByLabel('Console inactivity timeout')).toHaveValue('30m0s');
    await page.reload();
    await openTab('Sessions');
    await expect(page.getByLabel('CLI user-token lifetime')).toHaveValue('4h0m0s');
    process.stdout.write(
      'PASS actual settings form, immediate API update and reload persistence\n',
    );

    await openTab('Maintenance');
    const drained = await changeMaintenance('drain');
    await expect(
      page.getByText(
        'Ready for maintenance. Accepted work has finished and no Rollout remains open.',
        {
          exact: true,
        },
      ),
    ).toBeVisible();
    await assertReadiness('drain', drained, 'ready');
    const paused = await changeMaintenance('pause');
    await expect(
      page.getByText('Ready for maintenance. Accepted work has finished and plugins are paused.', {
        exact: true,
      }),
    ).toBeVisible();
    await assertReadiness('pause', paused, 'ready');
    const resumed = await changeMaintenance('off');
    await expect(action('pause')).toBeVisible();
    await expect(
      page.getByText('Ready for maintenance. Accepted work has finished and plugins are paused.', {
        exact: true,
      }),
    ).not.toBeVisible();
    await expect(page.getByText('The installation accepts work.', { exact: true })).toBeVisible();
    await assertReadiness('off', resumed, 'running');
    process.stdout.write(
      'PASS real Core/DP readiness and immediate removal of stale ready after resume\n',
    );
    const currentRevision = await changeMaintenance('drain');
    await action('off').click();
    const changed = await context.request.put(deployments, {
      headers: { Origin: url, 'If-Match': `"${currentRevision}"` },
      data: { maintenance: 'pause' },
    });
    assert.equal(changed.status(), 200);
    const newerRevision = (await changed.json()).revision;
    const staleWrite = page.waitForResponse(
      (response) => response.url() === deployments && response.request().method() === 'PUT',
    );
    await confirmation('off').click();
    const refused = await staleWrite;
    assert.equal(refused.status(), 412);
    assert.equal(refused.request().headers()['if-match'], `"${currentRevision}"`);
    await expect(dialog('off')).toBeHidden({ timeout: 15000 });
    await expect(
      page.getByText('These settings changed elsewhere. Reload them before saving again.').first(),
    ).toBeVisible();
    const after = await (await context.request.get(deployments)).json();
    assert.equal(after.maintenance, 'pause');
    assert.equal(after.revision, newerRevision);
    await page.getByRole('button', { name: 'Reload settings', exact: true }).click();
    await changeMaintenance('off');
    process.stdout.write(
      'PASS delayed confirmation cannot overwrite a newer maintenance revision\n',
    );

    const missing = await context.request.put(`${url}/platform-settings/sessions`, {
      headers: { Origin: url },
      data: { browser_idle_timeout: '15m', cli_token_ttl: '2h' },
    });
    assert.equal(missing.status(), 428);
    const invalid = await context.request.put(`${url}/platform-settings/sessions`, {
      headers: { Origin: url, 'If-Match': '"2"' },
      data: { browser_idle_timeout: '0s', cli_token_ttl: '2h' },
    });
    assert.equal(invalid.status(), 400);
    const csrf = await context.request.put(`${url}/platform-settings/sessions`, {
      headers: { Origin: 'https://untrusted.example.test', 'If-Match': '"2"' },
      data: { browser_idle_timeout: '15m', cli_token_ttl: '2h' },
    });
    assert.equal(csrf.status(), 403);
    process.stdout.write(
      'PASS write preconditions, duration validation and cookie-origin protection\n',
    );
    assert.deepEqual(pageErrors, [], 'The settings UI raised an unhandled browser error');
  } finally {
    await context.close();
    await browser.close();
  }
}
