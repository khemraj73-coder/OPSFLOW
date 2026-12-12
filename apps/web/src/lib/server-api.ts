import 'server-only';

/**
 * A verified, server-resolved session. The authentication adapter is responsible
 * for validating the identity-provider session and selecting the active tenant.
 * Never construct this object from browser input or localStorage.
 */
export type ServerSession = Readonly<{
  accessToken: string;
  organizationId: string;
  /** Unix epoch in milliseconds. */
  expiresAt: number;
}>;

export type ServerSessionResolver = () => Promise<ServerSession | null>;

export class AuthenticationRequiredError extends Error {
  constructor(message = 'A valid organization session is required') {
    super(message);
    this.name = 'AuthenticationRequiredError';
  }
}

export class OrganizationApiError extends Error {
  readonly status: number;
  readonly responseBody?: unknown;

  constructor(message: string, status: number, responseBody?: unknown) {
    super(message);
    this.name = 'OrganizationApiError';
    this.status = status;
    this.responseBody = responseBody;
  }
}

function apiOrigin(): URL {
  const configured = process.env.OPSFLOW_API_URL;
  if (!configured) throw new Error('OPSFLOW_API_URL is not configured');

  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error('OPSFLOW_API_URL must be an absolute URL');
  }

  if (url.pathname !== '/') throw new Error('OPSFLOW_API_URL must contain only the API origin, without a path');

  const localHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && localHost && url.protocol === 'http:')) {
    throw new Error('OPSFLOW_API_URL must use HTTPS outside local development');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('OPSFLOW_API_URL must not contain credentials, query parameters or a fragment');
  }
  return url;
}

function safeResourcePath(path: string): string {
  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    path.includes('://') ||
    path.includes('#')
  ) {
    throw new Error('Organization API paths must be relative to the active organization');
  }
  const pathname = path.split('?')[0] ?? '';
  const segments = pathname.split('/');
  for (const segment of segments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new Error('Organization API paths must contain valid URL encoding');
    }
    if (decoded === '..' || decoded === '.' || decoded.includes('/') || decoded.includes('\\')) {
      throw new Error('Organization API paths cannot traverse or escape path segments');
    }
  }
  return path;
}

function errorMessage(body: unknown, status: number): string {
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
    if (Array.isArray(message)) return message.filter((item) => typeof item === 'string').join(', ');
  }
  return `Organization API request failed (${status})`;
}

/**
 * Calls the organization-scoped API from a server component, route handler or
 * server action. The access token is attached only to this server-side request.
 */
export async function fetchOrganizationApi<T>(
  session: ServerSession,
  resourcePath: string,
  init: RequestInit = {},
): Promise<T> {
  if (!session.accessToken.trim() || !session.organizationId.trim()) {
    throw new AuthenticationRequiredError();
  }
  // Organization IDs are UUIDs in the database. Validate before URL construction
  // so malformed values cannot normalize into a different API path segment.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session.organizationId)) {
    throw new AuthenticationRequiredError('The organization session has an invalid organization identifier');
  }
  if (!Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now() + 30_000) {
    throw new AuthenticationRequiredError('The organization session is expired or about to expire');
  }

  const base = apiOrigin();
  const path = safeResourcePath(resourcePath);
  const url = new URL(`/api/v1/organizations/${encodeURIComponent(session.organizationId)}${path}`, base);
  if (url.origin !== base.origin) throw new Error('Organization API request escaped the configured API origin');

  const headers = new Headers(init.headers);
  headers.set('accept', 'application/json');
  headers.set('authorization', `Bearer ${session.accessToken}`);
  if (init.body !== undefined && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  });

  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get('content-type') ?? '';
  const body: unknown = contentType.includes('application/json')
    ? await response.json().catch(() => undefined)
    : await response.text().catch(() => undefined);

  if (!response.ok) {
    throw new OrganizationApiError(errorMessage(body, response.status), response.status, body);
  }
  return body as T;
}

/** Resolves a verified session before making a tenant-scoped request. */
export async function fetchForCurrentOrganization<T>(
  resolveSession: ServerSessionResolver,
  resourcePath: string,
  init: RequestInit = {},
): Promise<T> {
  const session = await resolveSession();
  if (!session) throw new AuthenticationRequiredError();
  return fetchOrganizationApi<T>(session, resourcePath, init);
}
