import { build } from 'esbuild';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const result = await build({
  stdin: {
    contents: `export { authService } from './src/features/auth/services/auth.service';
      export { http, setUnauthorizedHandler } from './src/services/api/http.service';
      export { useTokenStore } from './src/store/tokenStore';
      export { getActiveRequestCount } from './src/store/requestCounter';`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  alias: { '@': `${process.cwd()}/src` },
  define: { 'import.meta.env.VITE_API_URL': '"/api"', 'import.meta.env.VITE_APP_NAME': '"Test"' },
});
const { authService, http, useTokenStore, setUnauthorizedHandler, getActiveRequestCount } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
let calls;
let reply;
beforeEach(() => {
  useTokenStore.getState().clearTokens();
  setUnauthorizedHandler(() => {});
  calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return reply(url, options);
  };
});
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('login uses the portal response and does not send an existing token', async () => {
  useTokenStore.getState().setTokens('old', 'refresh');
  reply = () => json({ status: true, data: { token: 'new', refreshToken: 'next', roles: ['officer'] } });
  const result = await authService.login({ email: 'user@example.com', password: 'password' });
  assert.equal(result.token, 'new');
  assert.equal(calls[0].url, '/api/auth/login');
  assert.equal(calls[0].options.headers.get('Authorization'), null);
  assert.deepEqual(JSON.parse(calls[0].options.body), { email: 'user@example.com', password: 'password' });
});

test('registration and recovery send portal payloads and require successful status', async () => {
  reply = () => json({ status: true });
  await authService.register({ personName: 'A', companyName: 'B', email: 'a@b.com', mobileNumber: 1234, password: 'secret', roleId: 1 });
  await authService.forgot('a@b.com');
  await authService.verifyOtp('a@b.com', '123456');
  await authService.reset('a@b.com', '123456', 'secret', 'secret');
  assert.deepEqual(calls.map((call) => call.url), ['/api/auth/register', '/api/auth/forgot-password', '/api/auth/verify-otp', '/api/auth/reset-password']);
  assert.deepEqual(JSON.parse(calls[3].options.body), { email: 'a@b.com', otp: '123456', newPassword: 'secret', confirmPassword: 'secret' });
  reply = () => json({ status: false, message: 'Invalid code' });
  await assert.rejects(authService.verifyOtp('a@b.com', '123456'), /Invalid code/);
});

test('authenticated GET refreshes a rejected token and retries once', async () => {
  useTokenStore.getState().setTokens('old', 'refresh');
  reply = (url, options) => {
    if (url.endsWith('/auth/refreshToken')) return json({ status: true, data: { token: 'new', refreshToken: 'next' } });
    if (options.headers.get('Authorization') === 'Bearer old') return json({ message: 'Expired' }, 401);
    return json({ SUCCESS: true, DATA: { userId: 1, personName: 'User', email: 'u@example.com' } });
  };
  assert.equal((await authService.userInfo()).personName, 'User');
  assert.equal(calls.length, 3);
  assert.equal(calls[2].options.headers.get('Authorization'), 'Bearer new');
  assert.equal(useTokenStore.getState().refreshToken, 'next');
});

test('forbidden and empty responses do not clear the token', async () => {
  useTokenStore.getState().setTokens('token', 'refresh');
  reply = () => json({ message: 'Forbidden' }, 403);
  await assert.rejects(http.get('/private'), /Forbidden/);
  assert.equal(useTokenStore.getState().accessToken, 'token');
  reply = () => new Response(null, { status: 204 });
  assert.equal(await http.delete('/item'), undefined);
});


test('global loading counts concurrent requests and settles after errors', async () => {
  const pending = [];
  globalThis.fetch = () => new Promise((resolve, reject) => pending.push({ resolve, reject }));
  const first = http.get('/first');
  const second = http.get('/second');
  assert.equal(getActiveRequestCount(), 2);
  pending[0].resolve(json({ ok: true }));
  await first;
  assert.equal(getActiveRequestCount(), 1);
  pending[1].reject(new Error('network failure'));
  await assert.rejects(second);
  assert.equal(getActiveRequestCount(), 0);
});

test('request can skip the global loading indicator', async () => {
  let resolveRequest;
  globalThis.fetch = () => new Promise((resolve) => { resolveRequest = resolve; });
  const request = http.get('/background', { skipGlobalLoader: true });
  assert.equal(getActiveRequestCount(), 0);
  resolveRequest(json({ ok: true }));
  await request;
  assert.equal(getActiveRequestCount(), 0);
});

test('aborted request releases the global loading indicator', async () => {
  globalThis.fetch = async () => { throw new DOMException('Aborted', 'AbortError'); };
  await assert.rejects(http.get('/aborted'), { name: 'AbortError' });
  assert.equal(getActiveRequestCount(), 0);
});


test('password recovery requests do not activate the global loader', async () => {
  const pending = [];
  globalThis.fetch = () => new Promise((resolve) => pending.push(resolve));
  const requests = [
    authService.forgot('a@b.com'),
    authService.verifyOtp('a@b.com', '123456'),
    authService.reset('a@b.com', '123456', 'secret', 'secret'),
  ];
  assert.equal(getActiveRequestCount(), 0);
  pending.forEach((resolve) => resolve(json({ status: true })));
  await Promise.all(requests);
  assert.equal(getActiveRequestCount(), 0);
});


test('session restoration can skip the fullscreen loader', async () => {
  const pending = [];
  globalThis.fetch = (_url, options) => new Promise((resolve) => pending.push({ resolve, options }));
  const controller = new AbortController();
  const userRequest = authService.userInfo(controller.signal, { skipGlobalLoader: true });
  const refreshRequest = authService.refresh('refresh-token', { signal: controller.signal, skipGlobalLoader: true });
  assert.equal(getActiveRequestCount(), 0);
  assert.equal(pending[0].options.signal, controller.signal);
  assert.equal(pending[1].options.signal, controller.signal);
  pending[0].resolve(json({ SUCCESS: true, DATA: { userId: 1, personName: 'User', email: 'u@example.com' } }));
  pending[1].resolve(json({ status: true, data: { token: 'new-token' } }));
  await Promise.all([userRequest, refreshRequest]);
  assert.equal(getActiveRequestCount(), 0);
});
