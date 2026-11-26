import { describe, expect, it } from 'vitest';
import { escapeLike, formatMoney, slugify } from './format';

describe('format helpers', () => {
  it('slugify makes a safe web address', () => {
    expect(slugify('  Lahori Dera Café! ')).toBe('lahori-dera-cafe');
    expect(slugify('کیفے')).toBe('');
  });
  it('escapeLike neutralises wildcards', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
  });
  it('formatMoney shows rupees', () => {
    expect(formatMoney(1250.5, 'PKR', 'en')).toMatch(/1,250\.5/);
  });
});
