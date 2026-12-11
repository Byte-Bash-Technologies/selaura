// ─── Meeting Document Linking ────────────────────────────────────────────────
// Meeting Agenda, Notice and Minutes share the same agenda topics. The link
// used to be maintained only inside the mobile editors, which meant an older
// app build (or a partially filled Agenda form) could silently overwrite the
// real topics with a single generic placeholder item. These helpers enforce
// the link on the server so every client sees the same items.

export type MeetingDocType = 'NOTICE' | 'MINUTES' | 'AGENDA';

export interface SharedItem {
  id?: string;
  text?: string;
  agenda?: string;
  presenter?: string;
  subItems?: string[];
  discussion?: string;
  discussionIntro?: string;
  discussionPoints?: any[];
  decision?: string;
  deadline?: string;
  assignedTo?: string;
  [key: string]: any;
}

const GENERIC_PLACEHOLDERS = new Set([
  'meeting agenda & discussion',
  'meeting agenda and discussion',
  'agenda & discussion',
  'agenda and discussion',
  'meeting agenda',
  'agenda items',
  'agenda',
]);

const newItemId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function itemText(item: any): string {
  return String(item?.text ?? item?.agenda ?? '').trim();
}

export function itemKey(item: any): string {
  return itemText(item)
    .toLowerCase()
    .replace(/^\d+(?:\.\d+)*[.)]?\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isGenericPlaceholder(item: any): boolean {
  return GENERIC_PLACEHOLDERS.has(itemKey(item));
}

export function docItems(content: any): SharedItem[] {
  if (!content || typeof content !== 'object' || !Array.isArray(content.items)) {
    return [];
  }
  return content.items.filter((i: any) => i && typeof i === 'object');
}

export function realItems(content: any): SharedItem[] {
  return docItems(content).filter((i) => itemText(i) && !isGenericPlaceholder(i));
}

function findMatch(items: SharedItem[], item: SharedItem): SharedItem | undefined {
  if (item.id) {
    const byId = items.find((i) => i.id === item.id);
    if (byId) return byId;
  }
  const key = itemKey(item);
  return key ? items.find((i) => itemKey(i) === key) : undefined;
}

function mergePrimaryIntoSecondary(primary: SharedItem, secondary: SharedItem): SharedItem {
  const merged: SharedItem = { ...secondary, ...primary };
  const fallbackFields = [
    'discussion',
    'discussionIntro',
    'decision',
    'deadline',
    'assignedTo',
    'presenter',
  ];
  for (const field of fallbackFields) {
    if (!merged[field] && secondary[field]) merged[field] = secondary[field];
  }
  if (
    (!Array.isArray(primary.discussionPoints) || primary.discussionPoints.length === 0) &&
    Array.isArray(secondary.discussionPoints) &&
    secondary.discussionPoints.length > 0
  ) {
    merged.discussionPoints = secondary.discussionPoints;
  }
  if (
    (!Array.isArray(primary.subItems) || primary.subItems.length === 0) &&
    Array.isArray(secondary.subItems) &&
    secondary.subItems.length > 0
  ) {
    merged.subItems = secondary.subItems;
  }
  return merged;
}

/** Union of topics across documents, with the first list treated as authoritative for text. */
export function unionItems(primary: SharedItem[], ...others: SharedItem[][]): SharedItem[] {
  const result: SharedItem[] = primary
    .filter((i) => itemText(i) && !isGenericPlaceholder(i))
    .map((i) => ({ ...i }));

  for (const list of others) {
    for (const item of list) {
      if (!itemText(item) || isGenericPlaceholder(item)) continue;
      const match = findMatch(result, item);
      if (match) {
        Object.assign(match, mergePrimaryIntoSecondary(match, item));
      } else {
        result.push({ ...item });
      }
    }
  }
  return result;
}

export function toNoticeItems(items: SharedItem[], existing: SharedItem[] = []): any[] {
  return items.map((item) => {
    const match = findMatch(existing, item);
    return {
      id: item.id || match?.id || newItemId(),
      text: itemText(item),
      subItems: Array.isArray(item.subItems)
        ? item.subItems
        : Array.isArray(match?.subItems)
          ? match.subItems
          : [],
      presenter: item.presenter || match?.presenter || '',
    };
  });
}

export function toAgendaItems(items: SharedItem[], existing: SharedItem[] = []): any[] {
  return items.map((item) => {
    const match = findMatch(existing, item);
    return {
      id: item.id || match?.id || newItemId(),
      text: itemText(item),
      presenter: item.presenter || match?.presenter || '',
    };
  });
}

export function toMinutesItems(items: SharedItem[], existing: SharedItem[] = []): any[] {
  return items.map((item) => {
    const match = findMatch(existing, item);
    return {
      id: item.id || match?.id || newItemId(),
      agenda: itemText(item),
      discussion: item.discussion ?? match?.discussion ?? '',
      discussionIntro: item.discussionIntro ?? match?.discussionIntro ?? '',
      discussionPoints:
        (Array.isArray(item.discussionPoints) && item.discussionPoints.length > 0
          ? item.discussionPoints
          : Array.isArray(match?.discussionPoints)
            ? match.discussionPoints
            : []),
      decision: item.decision ?? match?.decision ?? '',
      deadline: item.deadline ?? match?.deadline ?? '',
      assignedTo: item.assignedTo ?? match?.assignedTo ?? item.presenter ?? '',
    };
  });
}

export interface DocContentMap {
  NOTICE?: any;
  MINUTES?: any;
  AGENDA?: any;
}

/**
 * Returns each stored document with the shared topic list aligned.
 * `preferred` puts the document currently being saved first so edits to a
 * topic's wording win, while decisions, sub-items and discussion points from
 * the other documents are preserved.
 */
export function reconcileDocs(docs: DocContentMap, preferred?: MeetingDocType): DocContentMap {
  const { NOTICE, MINUTES, AGENDA } = docs;
  const all = [NOTICE, AGENDA, MINUTES].filter(Boolean);

  // Notice & Agenda is the single place where topics are entered, so a Notice
  // save is authoritative: edits and deletions must reach Agenda and Minutes.
  // Empty or placeholder-only Agenda/Minutes saves still cannot wipe real topics.
  const noticeIsSourceOfTruth =
    preferred === 'NOTICE' && NOTICE && Array.isArray(NOTICE.items);

  let canonical: SharedItem[];
  if (noticeIsSourceOfTruth) {
    canonical = realItems(NOTICE);
  } else {
    const preferredDoc = preferred ? docs[preferred] : undefined;
    const preferredItems = preferredDoc ? realItems(preferredDoc) : [];
    canonical = unionItems(
      preferredItems,
      ...all
        .filter((doc) => doc !== preferredDoc)
        .map((doc) => realItems(doc)),
    );
  }

  const result: DocContentMap = {};
  if (NOTICE) result.NOTICE = { ...NOTICE, items: toNoticeItems(canonical, docItems(NOTICE)) };
  if (AGENDA) result.AGENDA = { ...AGENDA, items: toAgendaItems(canonical, docItems(AGENDA)) };
  if (MINUTES) result.MINUTES = { ...MINUTES, items: toMinutesItems(canonical, docItems(MINUTES)) };
  return result;
}
