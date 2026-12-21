import { lastImportText } from './health-import';

describe('health import status', () => {
  it('says whether the Shortcut is set up and when it last imported', () => {
    const none = { hasKey: false, keyCreatedAt: null, lastImportAt: null, lastImportDate: null };
    expect(lastImportText(none)).toBe('Not set up.');
    const fresh = { ...none, hasKey: true, keyCreatedAt: '2026-12-21T10:00:00Z' };
    expect(lastImportText(fresh)).toBe('Key made, nothing imported yet.');
    const used = { ...fresh, lastImportAt: '2026-12-21T21:30:00Z', lastImportDate: '2026-12-21' };
    expect(lastImportText(used)).toContain('Last import: 2026-12-21');
  });
});
