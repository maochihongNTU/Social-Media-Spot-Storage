export function getRequestOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') || 'http';

  if (forwardedHost) {
    return `${proto}://${forwardedHost}`;
  }
  if (host) {
    return `${proto}://${host}`;
  }

  const url = new URL(request.url);
  return url.origin;
}
