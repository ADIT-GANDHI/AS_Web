'use client';

import Header from '@/components/Header';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import YouTubeEmbedFrame from '@/components/Reusable/YouTubeEmbedFrame';
import { CLGlossaryPopup } from '../Poems/CLPoemPopups';
import ExploreSection from '@/components/shared/ExploreSection';
import WavyCard from '@/components/shared/WavyCard';
import WavyPaperPopup from '@/components/shared/WavyPaperPopup';
import ScriptToggleButtons, { type Script } from '@/components/shared/ScriptToggleButtons';
import './CLSongs.css'; // for the root marble bg + floating button overrides
import './CLSongDetails.css';
import SongDetailBackground from '@/components/Songs/SongDetailBackground';
import { resolveCmsAssetUrl, withAppBasePath } from '@/lib/resolveCmsAssetUrl';
import { resolveSongSingsLabel } from '@/lib/resolveSongSingsLabel';
/* MORE/LESS (commented out): import { truncateAtWord, truncateToFitLines } from '@/lib/truncateAtWord'; */

function firstExploreSongsText(data: Record<string, unknown> | undefined, keys: string[]): string {
  if (!data) return '';
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    const text = getText(value);
    if (text.trim()) return text.trim();
  }
  return '';
}

function exploreSongsPanelText(
  data: Record<string, unknown> | undefined,
  keys: string[]
): string {
  const raw = firstExploreSongsText(data, keys);
  return raw ? htmlToPlainText(raw) : '';
}

function extractYouTubeId(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  const m = url.match(/(?:v=|youtu\.be\/|embed\/)([^&?]+)/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]+$/.test(url.trim())) return url.trim();
  return '';
}

function getText(value: any): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    return value.englishTranslation || value.englishTransliteration || value.hindi || '';
  }
  return '';
}

/** CMS often returns HTML in `about` / lyrics fields — flatten for plain `<p>` / stanza splits. */
function htmlToPlainText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const SONG_ABOUT_LOREM =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';

/** Preserve CMS HTML for about / song_description; lorem when both are empty. */
function getAboutHtml(data: any): string {
  for (const field of [data?.about, data?.song_description]) {
    if (typeof field === 'string' && field.trim()) return field.trim();
    const t = getText(field);
    if (t.trim()) return t.trim();
  }
  return SONG_ABOUT_LOREM;
}

/** PDF: side chevrons only when the carousel can actually scroll (4+ cards). */
const VERSIONS_NAV_MIN = 4;

/*
 * MORE/LESS — commented out. To bring it back:
 * 1. Uncomment the truncateAtWord import above.
 * 2. Uncomment this block and remove the scroller SongAboutClamp below.
 * 3. In CLSongDetails.css, comment .cld-description-body--scroll and use --clamped.
 *
 * const ABOUT_MIN_LINES_CHARS = 220;
 * const ABOUT_CLAMP_LINES = 3;
 * function SongAboutClamp({ html }: { html: string }) {
 *   const plain = useMemo(() => htmlToPlainText(html).replace(/\s+/g, ' ').trim(), [html]);
 *   const [expanded, setExpanded] = useState(false);
 *   const [clipped, setClipped] = useState(() => truncateAtWord(plain, ABOUT_MIN_LINES_CHARS));
 *   const bodyRef = useRef<HTMLDivElement>(null);
 *   const isLong = plain.length > ABOUT_MIN_LINES_CHARS;
 *   useLayoutEffect(() => {
 *     const node = bodyRef.current;
 *     if (!node || expanded || !isLong) return;
 *     const fit = () => setClipped(truncateToFitLines(node, plain, ABOUT_CLAMP_LINES, '...more'));
 *     fit();
 *     const observer = new ResizeObserver(fit);
 *     observer.observe(node);
 *     return () => observer.disconnect();
 *   }, [plain, expanded, isLong]);
 *   if (!html.trim()) return null;
 *   const showHtml = expanded && /<[a-z][\s\S]*>/i.test(html);
 *   const toggle = isLong ? (
 *     <button type="button" className="cld-description-more" onClick={() => setExpanded((v) => !v)}>
 *       {expanded ? '...less' : '...more'}
 *     </button>
 *   ) : null;
 *   return (
 *     <div className="cld-description">
 *       {showHtml ? (
 *         <div className="cld-description-body"><div dangerouslySetInnerHTML={{ __html: html }} /> {toggle}</div>
 *       ) : (
 *         <div ref={bodyRef} className={`cld-description-body${isLong && !expanded ? ' cld-description-body--clamped' : ''}`}>
 *           {isLong && !expanded ? clipped : plain} {toggle}
 *         </div>
 *       )}
 *     </div>
 *   );
 * }
 */

/** About under the player: 3-line scroller, same 72px window as the …more / …less clamp.
 *  To switch back, follow the MORE/LESS comment above. */
function SongAboutClamp({ html }: { html: string }) {
  const plain = useMemo(() => htmlToPlainText(html).replace(/\s+/g, ' ').trim(), [html]);
  if (!html.trim()) return null;
  const showHtml = /<[a-z][\s\S]*>/i.test(html);

  return (
    <div className="cld-description">
      {showHtml ? (
        <div
          className="cld-description-body cld-description-body--scroll"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <div className="cld-description-body cld-description-body--scroll">{plain}</div>
      )}
    </div>
  );
}

/** Strip blank CMS paragraphs and convert them into stanza-break markers. */
function cleanLyricsHtml(html: string): string {
  if (!html) return html;
  return html
    // blank <p> = only whitespace / &nbsp; / <br> variants → stanza break marker
    .replace(/<p[^>]*>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '<div class="cld-lyric-sep"></div>')
    // collapse consecutive separators into one
    .replace(/(<div class="cld-lyric-sep"><\/div>\s*){2,}/gi, '<div class="cld-lyric-sep"></div>');
}

const TRANSLATOR_PARA_RE =
  /<p[^>]*>\s*(?:<[^>]+>\s*)*(?:Translation\s*:|Translated\s+by)\s*([\s\S]*?)<\/p>\s*$/i;

function readTranslatorFromHtml(html: string): { html: string; name: string } {
  if (!html) return { html: '', name: '' };
  const match = html.match(TRANSLATOR_PARA_RE);
  if (!match) return { html, name: '' };
  return {
    html: html.replace(TRANSLATOR_PARA_RE, '').trim(),
    name: htmlToPlainText(match[1]).replace(/\s+/g, ' ').trim(),
  };
}

function firstTranslatorName(data: any, ...htmlSources: string[]): string {
  const fromFields = firstLyricsField(
    data?.translator,
    data?.translated_by,
    data?.translator_name,
    data?.translation_by,
    data?.translator_display
  ).replace(/\s+/g, ' ').trim();
  if (fromFields) return fromFields;
  for (const html of htmlSources) {
    const name = readTranslatorFromHtml(html).name;
    if (name) return name;
  }
  return '';
}

/** First non-empty string from CMS fields (string or nested getText object). */
function firstLyricsField(...vals: any[]): string {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim()) return v;
    const t = getText(v);
    if (t.trim()) return t;
  }
  return '';
}

type CLSongDetailsPageProps = {
  data: any;
  songVersions?: any[];
  related?: any;
};

export default function CLSongDetailsPage({
  data,
  songVersions = [],
  related = null,
}: CLSongDetailsPageProps) {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const lyricsStageRef = useRef<HTMLDivElement | null>(null);
  const scriptScrollY = useRef<number | null>(null);
  const [script, setScript] = useState<Script>('transliteration');
  const [showNotes, setShowNotes] = useState(false);
  const [showGlossary, setShowGlossary] = useState(false);
  const changeScript = (next: Script) => {
    scriptScrollY.current = window.scrollY;
    setScript(next);
  };
  /* PREV: minHeight locked to the tallest script. English is taller, so
     coming back to transliteration left a blank gap under the poem.
     The stage now follows the script on screen. Scroll position is restored
     so the page does not jump. */
  useLayoutEffect(() => {
    const node = lyricsStageRef.current;
    if (node) node.style.minHeight = '';
    const y = scriptScrollY.current;
    scriptScrollY.current = null;
    if (y != null && window.scrollY !== y) window.scrollTo(0, y);
  }, [script]);

  const scrollVersions = (direction: 'left' | 'right') => {
    if (!sliderRef.current) return;
    const card = sliderRef.current.querySelector('.cld-version-card') as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(sliderRef.current).columnGap || getComputedStyle(sliderRef.current).gap) || 61;
    const step = (card?.offsetWidth ?? 215) + gap;
    sliderRef.current.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  /** Header stays the transliteration. Switching script must not move the page (23 Oct). */
  const headerTitle = useMemo(() => {
    return (
      getText(data?.Songtitle_transliteration) ||
      getText(data?.songTitleTransliteration) ||
      getText(data?.song_title_transliteration) ||
      getText(data?.umbrellaTitleText) ||
      getText(data?.umbrellaTitle) ||
      'Untitled'
    );
  }, [data]);

  /** Lyrics heading follows the script toggle. */
  const lyricsTitle = useMemo(() => {
    if (script === 'devanagari') {
      return (
        getText(data?.songTitleOriginal) ||
        getText(data?.song_title) ||
        getText(data?.umbrellaTitle) ||
        'Untitled'
      );
    }
    if (script === 'english') {
      return (
        getText(data?.songTitle) ||
        getText(data?.songtitletraan) ||
        getText(data?.english_translation) ||
        'Untitled'
      );
    }
    return headerTitle;
  }, [data, script, headerTitle]);

  const singer = (
    getText(data?.singer_display) ||
    getText(data?.singer_name) ||
    getText(data?.singer) ||
    ''
  ).toUpperCase();
  const singsLabel = resolveSongSingsLabel(
    {
      singer_ids: data?.singer_ids,
      singer_names: data?.singer_names,
      singer_display: data?.singer_display,
      singer: data?.singer,
      singer_name: data?.singer_name,
    },
    singer
  );
  const poetName = (getText(data?.poet) || '').trim();
  const poet = poetName.toUpperCase();
  const poetHref = poetName ? `/searche?search=${encodeURIComponent(poetName)}` : '';
  const year =
    getText(data?.year) ||
    getText(data?.Year) ||
    getText(data?.song_year) ||
    '';
  const location = getText(data?.location) || getText(data?.song_location) || '';
  const aboutHtml = useMemo(() => getAboutHtml(data), [data]);

  const lyricSources = useMemo(() => {
    const original = firstLyricsField(
      data?.songLyricsOriginal,
      data?.songLyrics,
      data?.songLyricsHindi,
      data?.song_lyrics_hindi,
      data?.songLyricsDevanagari
    );
    const translated = firstLyricsField(
      data?.songLyricsTranslated,
      data?.song_lyrics_translated
    );
    const translit = firstLyricsField(
      data?.songLyricsTransliteration,
      data?.song_lyrics_transliteration,
      data?.songLyricsNotes
    );
    return {
      devanagari: original,
      english: translated,
      transliteration: translit || original,
    };
  }, [data]);

  const lyricsSource = lyricSources[script];
  const disabledScripts = useMemo(() => {
    const hasPoem = (source: string) =>
      htmlToPlainText(source).replace(/\s+/g, ' ').trim().length > 0;
    return {
      devanagari: !hasPoem(lyricSources.devanagari),
      transliteration: !hasPoem(lyricSources.transliteration),
      english: !hasPoem(lyricSources.english),
    };
  }, [lyricSources]);

  const lyricsHtml =
    typeof lyricsSource === 'string' && /<[a-z][\s\S]*>/i.test(lyricsSource)
      ? readTranslatorFromHtml(lyricsSource).html
      : '';
  const lyrics: string = lyricsHtml ? '' : htmlToPlainText(lyricsSource);
  const translatorName = firstTranslatorName(
    data,
    firstLyricsField(data?.songLyricsTranslated, data?.song_lyrics_translated),
    typeof lyricsSource === 'string' ? lyricsSource : ''
  );
  const translatorId = String(
    data?.translator_ids?.[0] || data?.translator_id || data?.translator_raw || ''
  ).trim();
  const translatorHref = translatorId
    ? `/people/${translatorId}`
    : translatorName
      ? `/searche?search=${encodeURIComponent(translatorName)}`
      : '';
  const notesText = exploreSongsPanelText(data, ['notes']);
  const glossaryText = exploreSongsPanelText(data, [
    'glossary',
    'songglossary',
    'song_glossary',
    'songGlossary',
  ]);
  const hasNotes = notesText.trim().length > 0;
  const hasGlossary = glossaryText.trim().length > 0;
  const videoId = extractYouTubeId(data?.youtube_video_id || data?.youtubeVideoId || '');
  const soundCloudUrl = String(data?.soundCloudTrackUrl || data?.soundcloud_track_id || '').trim();

  // Split lyrics into stanzas (separated by blank lines)
  const stanzas = useMemo(
    () =>
      typeof lyrics === 'string'
        ? lyrics
            .split(/\n\s*\n/)
            .map((s) => s.trim())
            .filter(Boolean)
            .filter((s) => !/^(Translation\s*:|Translated\s+by)\b/i.test(s))
        : [],
    [lyrics]
  );

  const versionCards = (songVersions || []).map((item) => {
    const versionSinger = (
      getText(item?.singer_display) ||
      getText(item?.singer) ||
      ''
    ).toUpperCase();
    /* Dec 1 / client — listing + main title show year; carousel was missing it.
       CMS often leaves `year` empty and puts "(2006)" only on Songtitle_transliteration,
       while umbrellaTitleText has the bare title. Prefer umbrella for title, year from
       transliteration / any year field. */
    const umbrellaTitle =
      getText(item?.umbrellaTitleText) ||
      getText(item?.umbrellaTitle) ||
      '';
    const titledWithYear =
      getText(item?.Songtitle_transliteration) ||
      getText(item?.song_title_transliteration) ||
      getText(item?.song_title) ||
      '';
    const titleRaw = umbrellaTitle || titledWithYear || 'Untitled';
    const yearFromField =
      getText(item?.year) ||
      getText(item?.Year) ||
      getText(item?.song_year) ||
      getText(item?.year_of_production) ||
      getText(item?.year_of_recording) ||
      '';
    const yearFromTitle =
      titledWithYear.match(/\((\d{4})\)\s*$/)?.[1] ||
      titleRaw.match(/\((\d{4})\)\s*$/)?.[1] ||
      '';
    const year = yearFromField || yearFromTitle;
    const title = titleRaw.replace(/\s*\(\d{4}\)\s*$/, '').trim() || titleRaw;
    return {
      id: item?.id,
      title,
      subtitle: getText(item?.songTitle) || getText(item?.songtitletraan) || '',
      singer: versionSinger,
      singsLabel: resolveSongSingsLabel(item || {}, versionSinger),
      poet: (getText(item?.poet) || '').toUpperCase(),
      image: resolveCmsAssetUrl(item?.thumbnailUrl || item?.thumbnail_url),
      year,
    };
  });

  const showVersionsNav = versionCards.length >= VERSIONS_NAV_MIN;

  // Figma 361:1456 vs 361:1437 / 361:1444 — the card representing the
  // CURRENT version (the song being viewed) renders the title in dark grey
  // (var(--ajab-ink-700)). All other cards (alternative versions the user
  // can navigate to) render the title in pink. Match by id when possible;
  // when nothing matches (mock data, fresh API), fall back to the first
  // card so the row still reads as "1 current + N alternatives".
  const currentVersionIdx = (() => {
    if (data?.id != null) {
      const match = versionCards.findIndex((c) => String(c.id) === String(data.id));
      if (match >= 0) return match;
    }
    return 0;
  })();

  const relatedData =
    (related?.data as Record<string, unknown> | undefined) ||
    (related as Record<string, unknown> | null) ||
    {};

  const pageShellRef = useRef<HTMLDivElement>(null);

  return (
    <div className="cl-songs-page-root">
      <SongDetailBackground containerRef={pageShellRef} />
      <div ref={pageShellRef} className="min-h-screen">
        <Header />
        <main className="relative z-10">
          <div className="cld-page">
            {versionCards.length > 1 && (
            <section className="cld-versions-section">
              <div className="cld-versions-heading">
              <h2 className="cld-versions-title">{versionCards.length} Song Versions</h2>
                {/* Dedicated rule element (replaces ::after) so the divider cannot paint
                    across the slider/cards due to stacking or overflow quirks. */}
                <div className="cld-versions-title-rule" aria-hidden="true" />
              </div>
              <div className="cld-versions-slider-wrap">
                {/* Always render nav buttons so first card edge aligns with video below.
                    Hide them visually until 4+ versions (carousel actually scrolls). */}
                <button
                  type="button"
                  className="cld-slider-nav"
                  onClick={() => scrollVersions('left')}
                  aria-label="Previous song version"
                  style={{ visibility: showVersionsNav ? 'visible' : 'hidden' }}
                >
                  <ChevronLeft size={36} strokeWidth={2.8} />
                </button>
                <div className="cld-versions-slider" ref={sliderRef}>
                  {versionCards.map((card, idx) => (
                    // Figma 361:1437 / 361:1444 / 361:1456 — current version
                    // = dark grey title; alternative versions = pink title.
                    <WavyCard
                      key={`${card.id ?? 'v'}-${idx}`}
                      as="a"
                      href={withAppBasePath(`/songs/details/${card.id}`)}
                      imageSrc={card.image}
                      imageAlt={card.title}
                      className={`cld-version-card${idx === currentVersionIdx ? ' is-current' : ''}`}
                      bodyClassName="cld-version-card-body"
                      thumbClassName="cld-version-card-thumb"
                    >
                        <div className="cld-version-card-title">
                          {card.title}
                          {card.year && <span className="cld-version-card-year">({card.year})</span>}
                        </div>
                        {card.subtitle && (
                          <div className="cld-version-card-subtitle">{card.subtitle}</div>
                        )}
                        {card.singer && (
                          <div className="cld-version-card-meta">
                            {card.singsLabel} {card.singer}
                          </div>
                        )}
                        {card.poet && (
                          <div className="cld-version-card-meta">poet {card.poet}</div>
                        )}
                    </WavyCard>
                  ))}
                </div>
                <button
                  type="button"
                  className="cld-slider-nav"
                  onClick={() => scrollVersions('right')}
                  aria-label="Next song version"
                  style={{ visibility: showVersionsNav ? 'visible' : 'hidden' }}
                >
                  <ChevronRight size={36} strokeWidth={2.8} />
                </button>
              </div>
            </section>
            )}

            {/* Header / video / about — inset to match first version card (after in-flow chevron + gap). */}
            <div className="cld-detail-body-align">
              {/* ===== Song header row ─── Figma 361:1463 splits sizes ===== */}
            <div className="cld-song-header">
                <div className="cld-song-header-top">
                  <div className="cld-song-header-left">
                    <span className="cld-song-header-title-name">{headerTitle}</span>
                    {singer && (
                      <span className="cld-song-header-credits">
                        <span className="cld-song-header-sings">{singsLabel}</span>
                        <span className="cld-song-header-singer">
                          <Link
                            href={`/people/${data?.singer_ids?.[0] || data?.singer_raw || ''}`}
                            className="cld-singer-link"
                          >
                            {singer}
                          </Link>
                        </span>
                      </span>
                    )}
                  </div>
                </div>
                {(location || year) && (
                  <div className="cld-song-header-meta-row">
                    <span className="cld-song-header-meta">
                      {location}
                      {location && year ? ', ' : ''}
                      {year}
                    </span>
              </div>
                )}
            </div>

            {/* ===== Video ===== */}
            <div className="cld-video-wrap">
              {videoId ? (
                <YouTubeEmbedFrame videoId={videoId} title={headerTitle} />
              ) : soundCloudUrl ? (
                /* Dec 14 — audio-only songs have a SoundCloud link and no YouTube ID. */
                <iframe
                  src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(soundCloudUrl)}&visual=true&auto_play=false`}
                  title={headerTitle}
                  allow="autoplay"
                />
              ) : (
                <div className="cld-video-placeholder">Video unavailable</div>
              )}
            </div>

              {/* ===== Description — Figma 361:1473 ===== */}
              <SongAboutClamp html={aboutHtml} />
            </div>

            {/* Poems wave divider (full-bleed) between about text and poem */}
            <div className="cld-double-rule" aria-hidden="true" />

            {/* ===== Lyrics column: title + poem + notes/glossary (PDF) ===== */}
            <div className="cld-lyrics-notes-wrap">
            <div
              ref={lyricsStageRef}
              className="cld-lyrics-stage"
              data-script={script}
              style={
                (() => {
                  const raw =
                    data?.lyrics_line_height ??
                    data?.line_height ??
                    data?.song_line_height ??
                    data?.lyric_line_height;
                  const n = typeof raw === 'number' ? raw : parseFloat(String(raw ?? ''));
                  if (!Number.isFinite(n) || n <= 0) return undefined;
                  const lh = n > 4 ? n / 16 : n; /* px → em if CMS sends px */
                  return { ['--cld-lyrics-lh' as string]: String(lh) };
                })()
              }
            >
              <div className="cld-song-title-block">
                <h1 className="cld-song-title">{lyricsTitle}</h1>
                {poet && (
                  <div>
                    {/* Dec 1 — double space after poet label */}
                    <span className="cld-song-poet-label cld-song-poet">poet{'\u00A0\u00A0'}</span>
                    <Link href={poetHref} className="cld-song-poet cld-song-poet-link">
                      {poet}
                    </Link>
                  </div>
                )}
              </div>

              <WavyPaperPopup
                variant="inline"
                isOpen={showNotes && hasNotes}
                onClose={() => setShowNotes(false)}
                title="Song Notes"
                className="cld-notes-panel"
              >
                {notesText}
              </WavyPaperPopup>

              <WavyPaperPopup
                variant="inline"
                isOpen={showGlossary && hasGlossary}
                onClose={() => setShowGlossary(false)}
                title="Glossary"
                className="cld-glossary-panel"
              >
                {glossaryText}
              </WavyPaperPopup>

              {lyricsHtml ? (
                <div
                  className="cld-lyrics cld-lyrics--html"
                  dangerouslySetInnerHTML={{ __html: cleanLyricsHtml(lyricsHtml) }}
                />
              ) : (
                <div className="cld-lyrics">
                  {stanzas.length > 0 ? (
                    stanzas.map((stanza, i) => (
                      <div key={i} className="cld-lyrics-stanza">
                        {stanza.split('\n').map((line, j) => (
                          <div key={j}>{line}</div>
                        ))}
                      </div>
                    ))
                  ) : (
                    <div className="cld-lyrics-stanza">Lyrics unavailable</div>
                  )}
                </div>
              )}

              {translatorName && script === 'english' ? (
                <p className="cld-lyrics-translation">
                  {/* Dec 1 — double space after Translation; name stays pink link */}
                  Translation{'\u00A0\u00A0'}
                  {translatorHref ? (
                    <Link href={translatorHref} className="cld-lyrics-translation-name">
                      {translatorName}
                    </Link>
                  ) : (
                    <span className="cld-lyrics-translation-name">{translatorName}</span>
                  )}
                </p>
              ) : null}
            </div>

            <ScriptToggleButtons
              script={script}
              onChange={changeScript}
              disabledScripts={disabledScripts}
            />

            {/* ===== NOTES | GLOSSARY links ===== */}
            {(hasNotes || hasGlossary) && (
            <div className="cld-notes-glossary-row">
              {hasNotes && (
              <button
                type="button"
                className={`cld-notes-link${showNotes ? ' is-active' : ''}`}
                onClick={() => {
                  setShowGlossary(false);
                  setShowNotes((v) => !v);
                }}
              >
                NOTES
              </button>
              )}
              {hasNotes && hasGlossary && (
              <span className="cld-notes-glossary-sep">|</span>
              )}
              {hasGlossary && (
              <button
                type="button"
                className={`cld-glossary-link${showGlossary ? ' is-active' : ''}`}
                onClick={() => {
                  setShowNotes(false);
                  setShowGlossary((v) => !v);
                }}
              >
                GLOSSARY
              </button>
              )}
            </div>
            )}
            </div>

            {/* Poems wave divider (full-bleed) before Explore */}
            <div className="cld-double-rule" aria-hidden="true" />

            {/* ===== Explore section — Poems-style explore (shared clp-related skin) ===== */}
            <div className="cld-detail-body-align">
              <ExploreSection
                data={relatedData}
                className="clp-related"
                initialCount={3}
                seeMoreStep={3}
                descriptionLines={3}
                moreLabel="SEE MORE"
                lessLabel="SEE MORE"
                songDetailFooter
              />
            </div>
          </div>
        </main>
      </div>

      {/* Glossary and Notes are now inline fixed overlays — no portal needed */}
    </div>
  );
}
