import { htmlToPlainText } from '@/lib/mapPoemListItem';

const LOREM_SUBTITLE = 'Lorem ipsum dolor sit amet';
const LOREM_DESC =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

export type ExploreKeyword = {
  id: string;
  transliteration: string;
  translation: string;
};

export type ExploreListEntry = {
  bucket: 'songs' | 'poems' | 'reflections';
  item: any;
  formatTag: string;
};

function isAdminRelatedItem(item: unknown): boolean {
  const v = (item as { admin_related?: unknown } | null)?.admin_related;
  return v === true || v === 1 || v === '1' || v === 'true';
}

function sortRelatedByAdminFirst<T>(items: T[]): T[] {
  const admin: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    if (isAdminRelatedItem(item)) admin.push(item);
    else rest.push(item);
  }
  return [...admin, ...rest];
}

function norm(value: unknown): string {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sameText(a: string, b: string): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

function asArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

/** Theme chips for the Explore strip (transliteration + translation). */
export function getExploreKeywords(data: Record<string, unknown> | null | undefined): ExploreKeyword[] {
  const raw = asArray(data?.keywords);
  const seen = new Set<string>();
  const out: ExploreKeyword[] = [];
  for (const k of raw) {
    const id = norm(k?.id);
    const transliteration = norm(
      k?.word_transliteration || k?.title || k?.term || k?.word
    );
    const translationRaw = norm(
      k?.word_translation || k?.subtitle || k?.meaning || k?.translation
    );
    if (!id || !transliteration || seen.has(id)) continue;
    seen.add(id);
    const translation = sameText(transliteration, translationRaw) ? '' : translationRaw;
    out.push({ id, transliteration, translation });
  }
  return out;
}

function inferBucket(item: any): ExploreListEntry['bucket'] | null {
  if (!item || typeof item !== 'object') return null;
  if (
    item.Songtitle_transliteration != null ||
    item.umbrellaTitle != null ||
    item.songTitle != null ||
    item.youtube_video_id != null ||
    item.youtubeVideoId != null
  ) {
    return 'songs';
  }
  if (
    item.original_title != null ||
    item.couplet_transliteration != null ||
    item.couplet_translation != null
  ) {
    return 'poems';
  }
  if (
    item.format != null ||
    item.speaker_id != null ||
    item.reflection_excerpt != null ||
    item.verb != null ||
    (item.title != null && (item.interview_video != null || item.essay_content != null))
  ) {
    return 'reflections';
  }
  if (item.title != null && item.meta_description != null && !item.person_name) {
    return 'reflections';
  }
  return null;
}

function titleCaseFirst(value: string): string {
  const t = norm(value);
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

function formatTagFor(bucket: ExploreListEntry['bucket'], item: any): string {
  if (bucket === 'songs') return 'SONG';
  if (bucket === 'poems') return 'POEM';
  /* 11 Nov — “REFLECTION Interview” (prefix + subtype). PREV: subtype only.
     12 Nov — subtype rendered italic in ExploreSection (<em>). */
  const format = titleCaseFirst(item?.format || item?.reflection_type);
  return `REFLECTION ${format || 'Essay'}`;
}

function pushBucketItems(
  out: ExploreListEntry[],
  seen: Set<string>,
  bucket: ExploreListEntry['bucket'],
  items: any[]
) {
  for (const item of sortRelatedByAdminFirst(items)) {
    const id = item?.id != null && item?.id !== '' ? String(item.id) : '';
    const key = `${bucket}:${id || JSON.stringify(item).slice(0, 40)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      bucket,
      item: { ...item, admin_related: isAdminRelatedItem(item) },
      formatTag: formatTagFor(bucket, item),
    });
  }
}

function entriesFromNestedKeyword(kw: any): ExploreListEntry[] {
  const out: ExploreListEntry[] = [];
  const seen = new Set<string>();
  pushBucketItems(out, seen, 'songs', asArray(kw?.songs));
  pushBucketItems(out, seen, 'poems', asArray(kw?.poems));
  pushBucketItems(out, seen, 'reflections', asArray(kw?.reflections));
  return out;
}

function entriesFromTopLevel(data: Record<string, unknown>): ExploreListEntry[] {
  const out: ExploreListEntry[] = [];
  const seen = new Set<string>();
  pushBucketItems(out, seen, 'songs', asArray(data.songs));
  pushBucketItems(out, seen, 'poems', asArray(data.poems));
  pushBucketItems(out, seen, 'reflections', asArray(data.reflections));
  return out;
}

function keywordsHaveNestedContent(keywords: any[]): boolean {
  return keywords.some(
    (kw) =>
      asArray(kw?.songs).length > 0 ||
      asArray(kw?.poems).length > 0 ||
      asArray(kw?.reflections).length > 0
  );
}

/**
 * Round-robin merge so “All” is not just keyword[0]’s list padded with the rest.
 * Dec 1 client — Explore All looked identical to the first keyword chip.
 */
function interleaveKeywordEntries(keywords: any[]): ExploreListEntry[] {
  const queues = keywords.map((kw) => entriesFromNestedKeyword(kw));
  const out: ExploreListEntry[] = [];
  const seen = new Set<string>();
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const queue of queues) {
      while (queue.length) {
        const entry = queue.shift()!;
        const id =
          entry.item?.id != null && entry.item?.id !== ''
            ? String(entry.item.id)
            : '';
        const key = `${entry.bucket}:${id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(entry);
        progressed = true;
        break;
      }
    }
  }
  return out;
}

function entriesFromAllBucket(data: Record<string, unknown>): ExploreListEntry[] {
  const out: ExploreListEntry[] = [];
  const seen = new Set<string>();
  for (const item of asArray(data.all)) {
    const bucket = inferBucket(item) || 'songs';
    const id = item?.id != null && item?.id !== '' ? String(item.id) : '';
    const key = `${bucket}:${id || JSON.stringify(item).slice(0, 40)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      bucket,
      item: { ...item, admin_related: isAdminRelatedItem(item) },
      formatTag: formatTagFor(bucket, item),
    });
  }
  return out;
}

/**
 * Mixed Explore list.
 * - All (Dec 1 UI workaround for BE mix): prefer CMS `data.all` (curated related
 *   + cross-keyword picks), then append interleaved leftover keyword rows so
 *   All ≠ first keyword. Fall back to interleaved keywords / top-level buckets.
 * - Keyword: that keyword's nested arrays only.
 */
export function buildExploreEntries(
  data: Record<string, unknown> | null | undefined,
  activeKeywordId: 'all' | string
): ExploreListEntry[] {
  if (!data) return [];
  const keywords = asArray(data.keywords);

  if (activeKeywordId !== 'all') {
    const kw = keywords.find((k) => String(k?.id) === String(activeKeywordId));
    if (!kw) return [];
    const nested = entriesFromNestedKeyword(kw);
    if (nested.length) return nested;
    return [];
  }

  const curatedAll = entriesFromAllBucket(data);
  if (curatedAll.length) {
    const seen = new Set(
      curatedAll.map((e) => {
        const id =
          e.item?.id != null && e.item?.id !== '' ? String(e.item.id) : '';
        return `${e.bucket}:${id}`;
      })
    );
    const extras: ExploreListEntry[] = [];
    for (const entry of interleaveKeywordEntries(keywords)) {
      const id =
        entry.item?.id != null && entry.item?.id !== ''
          ? String(entry.item.id)
          : '';
      const key = `${entry.bucket}:${id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      extras.push(entry);
    }
    return [...curatedAll, ...extras];
  }

  if (keywordsHaveNestedContent(keywords)) {
    const out = interleaveKeywordEntries(keywords);
    const admin = out.filter((e) => isAdminRelatedItem(e.item));
    const rest = out.filter((e) => !isAdminRelatedItem(e.item));
    return [...admin, ...rest];
  }

  return entriesFromTopLevel(data);
}

export function getExploreItemTitle(item: any, bucket: ExploreListEntry['bucket']): string {
  if (bucket === 'poems') {
    for (const field of [
      item?.english_transliteration,
      item?.couplet_transliteration,
      item?.meta_title,
      item?.title,
      item?.original_title,
    ]) {
      const t = norm(field);
      if (t) return t;
    }
    return 'Untitled';
  }
  for (const field of [
    item?.Songtitle_transliteration,
    item?.song_title_transliteration,
    item?.english_transliteration,
    item?.umbrellaTitleText,
    item?.umbrellaTitle,
    item?.title,
    item?.original_title,
  ]) {
    const t = norm(field);
    if (t) return t;
  }
  return 'Untitled';
}

/**
 * Italic line beside the title = English translation of the title.
 * Poems: `english_translation`. Songs: `english_translation` / `songtitletraan`.
 * Duplicate of the transliteration title (common CMS bug) is skipped.
 */
export function getExploreItemSubtitle(item: any, bucket: ExploreListEntry['bucket'], title: string): string {
  const candidates =
    bucket === 'poems'
      ? [item?.english_translation, item?.couplet_translation, item?.subtitle]
      : bucket === 'songs'
        ? [
            item?.english_translation,
            item?.songTitle,
            item?.songtitletraan,
            item?.subtitle,
          ]
        : [item?.subtitle, item?.word_translation];

  const titleN = norm(title);
  for (const c of candidates) {
    const value = norm(c);
    if (!value) continue;
    if (sameText(value, titleN)) continue;
    return value;
  }
  return LOREM_SUBTITLE;
}

function normalizeExplorePlain(raw: string): string {
  return htmlToPlainText(String(raw || ''))
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reflection card body. Related rows only carry `meta_description` (escaped
 * quotes); the usable copy is `reflection_excerpt` / `thumbnail_excerpt`.
 * Thumbnail is a shorter cut of the same text, so the longer plain value wins.
 */
export function pickReflectionExploreExcerpt(item: any): string {
  let best = '';
  for (const value of [
    item?.reflection_excerpt,
    item?.thumbnail_excerpt,
    item?.thumbnailexcerpt,
  ]) {
    const text = normalizeExplorePlain(String(value || ''));
    if (text.length > best.length) best = text;
  }
  return best;
}

export function getExploreItemDescription(item: any, bucket: ExploreListEntry['bucket']): string {
  if (bucket === 'poems') {
    const raw =
      item?.thumbnail_excerpt ||
      item?.thumbnailexcerpt ||
      item?.meta_description ||
      item?.couplet_transliteration ||
      '';
    return normalizeExplorePlain(String(raw)) || LOREM_DESC;
  }

  if (bucket === 'reflections') {
    return pickReflectionExploreExcerpt(item) || LOREM_DESC;
  }

  const raw =
    item?.about ||
    item?.description ||
    item?.meta_description ||
    item?.metaDescription ||
    item?.thumbnail_excerpt ||
    item?.thumbnailexcerpt ||
    '';
  return normalizeExplorePlain(String(raw)) || LOREM_DESC;
}

/** Infer bucket for raw (unmapped) related rows — used by song detail raw API. */
export function inferExploreBucket(item: any): ExploreListEntry['bucket'] | null {
  return inferBucket(item);
}
