import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, test } from 'node:test';
import {
  AuthenticationRequiredError,
  OrganizationApiError,
  fetchForCurrentOrganization,
  fetchOrganizationApi,
} from '../src/lib/server-api.ts';

const originalFetch = globalThis.fetch;
const originalApiUrl = process.env.OPSFLOW_API_URL;
const originalNodeEnv = process.env.NODE_ENV;
const organizationId = '123e4567-e89b-42d3-a456-426614174000';

function session(overrides = {}) {
  return {
    accessToken: 'server-side-test-token',
    organizationId,
    expiresAt: Date.now() + 120_000,
    ...overrides,
  };
}

function configureApi(url = 'https://api.opsflow.example') {
  process.env.OPSFLOW_API_URL = url;
  process.env.NODE_ENV = 'production';
}

test('server API entry point retains the Next.js server-only marker', async () => {
  const source = await readFile(new URL('../src/lib/server-api.ts', import.meta.url), 'utf8');
  assert.match(source, /^import ['"]server-only['"];/);
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiUrl === undefined) delete process.env.OPSFLOW_API_URL;
  else process.env.OPSFLOW_API_URL = originalApiUrl;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
});

test('binds requests to the session organization and sends credentials only server-side', async () => {
  configureApi();
  let requestedUrl;
  let requestedInit;
  globalThis.fetch = async (url, init) => {
    requestedUrl = String(url);
    requestedInit = init;
    return new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  const result = await fetchOrganizationApi(session(), '/tasks?limit=10');

  assert.deepEqual(result, { items: [] });
  assert.equal(
    requestedUrl,
    'https://api.opsflow.example/api/v1/organizations/' + organizationId + '/tasks?limit=10',
  );
  assert.equal(new Headers(requestedInit.headers).get('authorization'), 'Bearer server-side-test-token');
  assert.equal(requestedInit.cache, 'no-store');
  assert.equal(requestedInit.credentials, 'omit');
  assert.equal(requestedInit.redirect, 'error');
});

test('rejects a malformed organization identifier before making a request', async () => {
  configureApi();
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('{}');
  };

  await assert.rejects(
    fetchOrganizationApi(session({ organizationId: '../another-tenant' }), '/tasks'),
    AuthenticationRequiredError,
  );
  assert.equal(called, false);
});

test('rejects expired or nearly expired sessions before making a request', async () => {
  configureApi();
  await assert.rejects(
    fetchOrganizationApi(session({ expiresAt: Date.now() + 1_000 }), '/tasks'),
    AuthenticationRequiredError,
  );
});

test('rejects absolute, traversing, encoded-separator and malformed resource paths', async (t) => {
  configureApi();
  const unsafePaths = [
    '//attacker.example/tasks',
    'https://attacker.example/tasks',
    '/../tasks',
    '/%2e%2e/tasks',
    '/tasks/%2Fetc',
    '/tasks/%5cadmin',
    '/tasks/%zz',
    '/tasks#fragment',
  ];

  for (const path of unsafePaths) {
    await t.test(path, async () => {
      configureApi();
      await assert.rejects(fetchOrganizationApi(session(), path), /Organization API paths/);
    });
  }
});

test('rejects API base URLs that include paths or credentials', async () => {
  process.env.NODE_ENV = 'production';
  for (const base of [
    'https://api.opsflow.example/v1',
    'https://user:password@api.opsflow.example',
    'https://api.opsflow.example?tenant=other',
    'http://api.opsflow.example',
  ]) {
    process.env.OPSFLOW_API_URL = base;
    await assert.rejects(fetchOrganizationApi(session(), '/tasks'), /OPSFLOW_API_URL/);
  }
});

test('resolves a server session before making a tenant-scoped request', async () => {
  configureApi();
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };

  await assert.rejects(
    fetchForCurrentOrganization(async () => null, '/tasks'),
    AuthenticationRequiredError,
  );
  assert.equal(called, false);
});

test('preserves safe API error status and structured response details', async () => {
  configureApi();
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ message: 'Permission denied', code: 'FORBIDDEN' }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    });

  await assert.rejects(
    fetchOrganizationApi(session(), '/tasks'),
    (error) => {
      assert.ok(error instanceof OrganizationApiError);
      assert.equal(error.status, 403);
      assert.deepEqual(error.responseBody, { message: 'Permission denied', code: 'FORBIDDEN' });
      return true;
    },
  );
});
