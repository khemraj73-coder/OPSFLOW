import { parseCorsOrigins } from './cors-origins';

describe('parseCorsOrigins', () => {
  it('disables cross-origin access when no origins are configured', () => {
    expect(parseCorsOrigins(undefined, 'development')).toEqual([]);
    expect(parseCorsOrigins('  ', 'production')).toEqual([]);
  });

  it('parses and deduplicates exact HTTPS origins', () => {
    expect(parseCorsOrigins('https://app.example.com,https://admin.example.com,https://app.example.com', 'production')).toEqual([
      'https://app.example.com',
      'https://admin.example.com',
    ]);
  });

  it('allows HTTP only for localhost during non-production development', () => {
    expect(parseCorsOrigins('http://localhost:3000,http://127.0.0.1:3000', 'development')).toEqual([
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ]);
  });

  it.each([
    ['https://app.example.com/path', 'production'],
    ['https://app.example.com?tenant=one', 'production'],
    ['https://user:password@app.example.com', 'production'],
    ['http://app.example.com', 'production'],
    ['http://localhost:3000', 'production'],
    ['*', 'development'],
    ['https://app.example.com,', 'production'],
  ])('rejects unsafe origin configuration %s', (configured, environment) => {
    expect(() => parseCorsOrigins(configured, environment)).toThrow();
  });
});
