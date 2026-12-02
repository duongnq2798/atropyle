/**
 * The DeWEB build has no backend (spec §2): the index, the keeper's health and the email alerts exist only on the main
 * site, whose own /status/ this links when the deployment names it (`webUrl`). A plain link, so this costs the site's
 * script budget almost nothing.
 */
export function mainStatus(webUrl: string | null | undefined): URL | null {
  try {
    const u = new URL('status/', webUrl ?? '');
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  } catch {
    return null;
  }
}
