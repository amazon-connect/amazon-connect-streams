// The published bundle defines a global md5(string, key, raw). Streams code no longer calls it, but
// pages that load the bundle can, so it stays until a minor release removes it.
describe('md5 global', () => {
  const fox = 'The quick brown fox jumps over the lazy dog';
  const toHex = (raw) => Array.from(raw, (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

  it('is defined on the page that loads the bundle', () => {
    expect(typeof window.md5).toBe('function');
  });

  it('returns the hex MD5 digest', () => {
    expect(window.md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(window.md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(window.md5(fox)).toBe('9e107d9d372bb6826bd81d3542a419d6');
  });

  it('returns the hex HMAC-MD5 when given a key', () => {
    expect(window.md5(fox, 'key')).toBe('80070713463e7749b90c2dc24911e275');
    // A key longer than the 64-byte block is hashed first.
    expect(window.md5('abc', 'k'.repeat(80))).toBe('f6adea3fb984f72a9f554259f0c5233b');
  });

  it('returns the raw digest when raw is set', () => {
    expect(toHex(window.md5('abc', undefined, true))).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(toHex(window.md5(fox, 'key', true))).toBe('80070713463e7749b90c2dc24911e275');
  });
});
