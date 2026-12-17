/**
 * The path the routes are written for. In production Caddy strips the API prefix before the request arrives; in
 * dev Vite's proxy does. A request that still carries it (the server reached directly) is stripped here, so one
 * build answers both ways.
 */
export function stripPrefix(url: string, prefix: string): string {
  if (url === prefix) return "/";
  if (url.startsWith(`${prefix}/`) || url.startsWith(`${prefix}?`)) {
    const rest = url.slice(prefix.length);
    return rest.startsWith("?") ? `/${rest}` : rest;
  }
  return url;
}
