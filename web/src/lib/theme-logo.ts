/**
 * The site uses a dark theme, so ESPN logos must use the light `/500-dark/`
 * variant to stay readable. Non-ESPN URLs are returned unchanged.
 */
export function toDarkThemeLogo(url?: string | null): string {
  if (!url) return '';
  return url.replace('/soccer/500/', '/soccer/500-dark/');
}
