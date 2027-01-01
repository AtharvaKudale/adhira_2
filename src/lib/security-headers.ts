/**
 * Headers that limit what a browser may do with our pages. Values a route has already set are kept,
 * because private files use a stricter policy. The public site has no frame rule: Lovable's editor
 * shows it in a frame. The admin panel may only be framed by this site.
 */
export function withSecurityHeaders(request: Request, response: Response): Response {
  const admin = /^\/(admin|api)(\/|$)/.test(new URL(request.url).pathname);
  const headers = new Headers(response.headers);
  const add = (name: string, value: string) => {
    if (!headers.has(name)) headers.set(name, value);
  };
  add("x-content-type-options", "nosniff");
  add("referrer-policy", "strict-origin-when-cross-origin");
  add("permissions-policy", "camera=(), microphone=(), geolocation=()");
  add(
    "content-security-policy",
    `base-uri 'self'; object-src 'none'${admin ? "; frame-ancestors 'self'" : ""}`,
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
