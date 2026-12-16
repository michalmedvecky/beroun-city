import { describe, expect, it } from 'vitest';
import { isLocal, parseArgs, percentile } from './args.js';

describe('args', () => {
  it('reads values and flags', () => {
    const args = parseArgs(['--url', 'http://x', '--force', '--phones', '30']);
    expect(args.get('url')).toBe('http://x');
    expect(args.get('force')).toBe('true');
    expect(args.get('phones')).toBe('30');
  });
  it('takes percentiles of a sorted list', () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50)).toBe(6);
    expect(percentile([], 95)).toBe(0);
  });
  it('knows local addresses', () => {
    expect(isLocal('http://localhost:5115')).toBe(true);
    expect(isLocal('https://demo.example.org')).toBe(false);
  });
});
