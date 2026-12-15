/** Removes HTML tags and decodes the few entities feeds use. Tags are stripped until stable so
 * nested fragments such as `<<b>script>` cannot survive, and `&amp;` is decoded last so an
 * encoded entity such as `&amp;lt;` is not decoded twice. */
export function stripHtml(html: string): string {
  let text = html.replace(/<\/p>/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n');
  let previous: string;
  do {
    previous = text;
    text = text.replace(/<[^<>]*>/g, '');
  } while (text !== previous);
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}
