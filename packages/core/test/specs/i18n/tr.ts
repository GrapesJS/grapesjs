import en from '../../../src/i18n/locale/en';
import tr from '../../../src/i18n/locale/tr';

const keys = (obj: Record<string, any>, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

describe('Turkish locale', () => {
  test('translates every English message', () => {
    const translated = keys(tr);
    expect(keys(en).filter((key) => !translated.includes(key))).toEqual([]);
  });

  test('labels horizontal and vertical scale correctly', () => {
    expect(tr.styleManager.properties['transform-scale-x']).toBe('Yatay Oran');
    expect(tr.styleManager.properties['transform-scale-y']).toBe('Dikey Oran');
  });
});
