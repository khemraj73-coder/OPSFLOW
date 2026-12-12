export function parseCorsOrigins(
  configured: string | undefined,
  nodeEnvironment: string | undefined,
): string[] {
  if (configured === undefined || configured.trim() === '') return [];

  const entries = configured.split(',').map((entry) => entry.trim());
  if (entries.some((entry) => entry.length === 0)) {
    throw new Error('CORS_ORIGINS must be a comma-separated list of exact origins');
  }

  const origins = new Set<string>();
  for (const entry of entries) {
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      throw new Error('CORS_ORIGINS contains an invalid origin');
    }

    if (
      url.origin !== entry ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/'
    ) {
      throw new Error('CORS_ORIGINS entries must be exact origins without paths or credentials');
    }

    const localHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(nodeEnvironment !== 'production' && localHost && url.protocol === 'http:')) {
      throw new Error('CORS_ORIGINS must use HTTPS outside local development');
    }
    origins.add(url.origin);
  }

  return [...origins];
}
