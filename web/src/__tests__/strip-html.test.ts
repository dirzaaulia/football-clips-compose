import { describe, expect, it } from 'vitest';
import { stripHtml } from '@/lib/strip-html';

describe('stripHtml', () => {
  it('removes tags and keeps paragraph breaks', () => {
    expect(stripHtml('<p>One</p><p>Two<br/>Three</p>')).toBe('One\n\nTwo\nThree');
  });

  it('does not let nested fragments rebuild a tag', () => {
    expect(stripHtml('<<b>script>alert(1)<</b>/script>')).not.toContain('<script');
  });

  it('decodes &amp; last so encoded entities are not decoded twice', () => {
    expect(stripHtml('Tom &amp;lt; Jerry &quot;ok&quot;')).toBe('Tom &lt; Jerry "ok"');
  });
});
