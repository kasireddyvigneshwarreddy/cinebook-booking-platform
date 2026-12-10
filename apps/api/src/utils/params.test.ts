import { describe, expect, it } from 'vitest';
import { paramStr } from './params.js';
describe('paramStr', () => {
  it('returns a scalar route parameter unchanged', () => { expect(paramStr('movie-123')).toBe('movie-123'); });
  it('returns the first value when Express supplies repeated parameters', () => { expect(paramStr(['first', 'second'])).toBe('first'); });
  it('returns an empty string for missing or empty parameter arrays', () => { expect(paramStr(undefined)).toBe(''); expect(paramStr([])).toBe(''); });
});