import { describe, expect, it } from 'vitest';
import { escapeHtml } from './email.service.js';

describe('escapeHtml', () => {
  it('escapes all HTML-sensitive characters', () => {
    expect(escapeHtml(`<script>alert("x" & 'y')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;',
    );
  });

  it('leaves ordinary text and Unicode characters unchanged', () => {
    expect(escapeHtml('CineBook — ₹1,250.00')).toBe('CineBook — ₹1,250.00');
  });

  it('escapes ampersands before they can be interpreted as entities', () => {
    expect(escapeHtml('&lt;img src=x&gt;')).toBe('&amp;lt;img src=x&amp;gt;');
  });
});
