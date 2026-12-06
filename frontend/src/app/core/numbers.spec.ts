import { toWeight } from './day.model';
import { parseDecimal } from './numbers';

describe('parseDecimal', () => {
  it('reads a comma or a dot as the decimal separator', () => {
    expect(parseDecimal('104,6')).toBe(104.6);
    expect(parseDecimal(' 104.6 ')).toBe(104.6);
    expect(parseDecimal('80')).toBe(80);
    expect(parseDecimal('42,')).toBe(42); // still typing
    expect(parseDecimal(',5')).toBe(0.5);
  });

  it('rejects anything that is not a plain number', () => {
    for (const raw of ['', ' ', 'abc', '12kg', '1.2.3', '1,2,3', '-5', '1e3']) {
      expect(parseDecimal(raw)).toBeNull();
    }
  });
});

describe('toWeight', () => {
  it('rounds to 0.1 kg and drops implausible weights', () => {
    expect(toWeight(104.64)).toBe(104.6);
    expect(toWeight(30)).toBeNull();
    expect(toWeight(300)).toBeNull();
    expect(toWeight(null)).toBeNull();
  });
});
