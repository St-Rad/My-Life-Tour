import { describe, expect, it } from 'vitest';
import { safeExternalUrl } from './url.js';

describe('safeExternalUrl', () => {
  it('allows http and https', () => {
    expect(safeExternalUrl('https://www.setlist.fm/setlist/abc.html')).toBe(
      'https://www.setlist.fm/setlist/abc.html',
    );
    expect(safeExternalUrl('http://example.com/')).toBe('http://example.com/');
  });

  it('rejects javascript: URLs', () => {
    // The v1 regression: HTML-escaping quotes did nothing to stop this
    // reaching an href, and the URL came from model output.
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('JaVaScRiPt:alert(1)')).toBeNull();
  });

  it('rejects data: URLs', () => {
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('rejects malformed or relative input', () => {
    expect(safeExternalUrl('/relative/path')).toBeNull();
    expect(safeExternalUrl('not a url')).toBeNull();
  });

  it('treats empty input as absent', () => {
    expect(safeExternalUrl('')).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
    expect(safeExternalUrl(undefined)).toBeNull();
  });
});
