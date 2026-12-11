import {
  isGenericPlaceholder,
  realItems,
  reconcileDocs,
} from './agenda-doc-links';

describe('agenda-doc-links (ported from att-app-smce)', () => {
  it('flags generic placeholders', () => {
    expect(isGenericPlaceholder({ text: 'Meeting Agenda & Discussion' })).toBe(
      true,
    );
    expect(isGenericPlaceholder({ text: 'Approve budget 2026' })).toBe(false);
  });

  it('filters placeholders out of realItems', () => {
    const items = realItems({
      items: [{ text: 'Agenda' }, { text: 'Review admissions' }],
    });
    expect(items).toHaveLength(1);
    expect(items[0].text).toBe('Review admissions');
  });

  it('reconciles NOTICE/AGENDA/MINUTES onto the same topics', () => {
    const out = reconcileDocs(
      {
        NOTICE: { items: [{ id: '1', text: 'Approve budget' }] },
        AGENDA: { items: [{ id: '1', text: 'Approve budget' }] },
        MINUTES: {
          items: [{ id: '1', agenda: 'Approve budget', decision: 'Approved' }],
        },
      },
      'NOTICE',
    );
    expect(out.NOTICE?.items[0].text).toBe('Approve budget');
    expect(out.AGENDA?.items[0].text).toBe('Approve budget');
    expect(out.MINUTES?.items[0].agenda).toBe('Approve budget');
    expect(out.MINUTES?.items[0].decision).toBe('Approved');
  });

  it('a NOTICE save is authoritative for deletions', () => {
    const out = reconcileDocs(
      {
        NOTICE: { items: [{ id: '1', text: 'Only topic' }] },
        AGENDA: {
          items: [
            { id: '1', text: 'Only topic' },
            { id: '2', text: 'Deleted topic' },
          ],
        },
      },
      'NOTICE',
    );
    expect(out.AGENDA?.items).toHaveLength(1);
  });
});
