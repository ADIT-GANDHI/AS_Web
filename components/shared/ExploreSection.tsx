'use client';

import Link from 'next/link';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  buildExploreEntries,
  getExploreItemDescription,
  getExploreItemSubtitle,
  getExploreItemTitle,
  getExploreKeywords,
  type ExploreListEntry,
} from '@/lib/exploreRelated';
import { getRelatedDetailHref } from '@/lib/relatedDetailHref';
import { resolveCmsAssetUrl, withAppBasePath } from '@/lib/resolveCmsAssetUrl';
import { truncateAtWord } from '@/lib/truncateAtWord';
import './ExploreSection.css';

const EXPLORE_INITIAL_COUNT = 3;

type ExploreSectionProps = {
  /** Related API `data` object (raw or normalized). */
  data: Record<string, unknown> | null | undefined;
  className?: string;
  /** Number of rows shown before the See More control. */
  initialCount?: number;
  /**
   * Clamp descriptions to N lines with a trailing ellipsis and drop the
   * read-more toggle (Poems design). Omit to keep the "…more" behaviour.
   */
  descriptionLines?: number;
  /**
   * When set, See More reveals this many extra rows per click.
   * Omit to keep the default expand-all / collapse behaviour.
   */
  seeMoreStep?: number;
  /** Song detail says "explore". Other pages keep SEE MORE / SEE LESS. */
  moreLabel?: string;
  lessLabel?: string;
  /**
   * Song detail footer: All → SEE MORE (caps, 300); theme tab → Explore {name}
   * italic + link to search. Other pages keep moreLabel / lessLabel.
   */
  songDetailFooter?: boolean;
};

function entryKey(entry: ExploreListEntry, index: number): string {
  const id =
    entry.item?.id != null && entry.item?.id !== ''
      ? String(entry.item.id)
      : 'noid';
  return `${entry.bucket}-${id}-${index}`;
}

export default function ExploreSection({
  data,
  className = '',
  initialCount = EXPLORE_INITIAL_COUNT,
  descriptionLines,
  seeMoreStep,
  moreLabel = 'SEE MORE',
  lessLabel = 'SEE LESS',
  songDetailFooter = false,
}: ExploreSectionProps) {
  const clampLines = descriptionLines && descriptionLines > 0 ? descriptionLines : 0;
  const step = seeMoreStep && seeMoreStep > 0 ? seeMoreStep : 0;
  const keywords = useMemo(() => getExploreKeywords(data), [data]);
  const [activeKeywordId, setActiveKeywordId] = useState<'all' | string>('all');
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [listExpanded, setListExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(initialCount);
  const themesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveKeywordId('all');
    setExpandedRows({});
    setListExpanded(false);
    setVisibleCount(initialCount);
  }, [data, initialCount]);

  useEffect(() => {
    setListExpanded(false);
    setExpandedRows({});
    setVisibleCount(initialCount);
  }, [activeKeywordId, initialCount]);

  const entries = useMemo(
    () => buildExploreEntries(data, activeKeywordId),
    [data, activeKeywordId]
  );

  const displayed = useMemo(() => {
    if (step) return entries.slice(0, Math.max(initialCount, visibleCount));
    if (listExpanded || entries.length <= initialCount) return entries;
    return entries.slice(0, initialCount);
  }, [entries, initialCount, listExpanded, step, visibleCount]);

  const hasMore = step
    ? displayed.length < entries.length
    : entries.length > initialCount;
  const showSeeMore = step
    ? displayed.length < entries.length || visibleCount > initialCount
    : hasMore;
  const activeKeyword = useMemo(
    () => keywords.find((kw) => kw.id === activeKeywordId) || null,
    [keywords, activeKeywordId]
  );
  const themeFooterName = activeKeyword
    ? [activeKeyword.transliteration, activeKeyword.translation].filter(Boolean).join(' ')
    : '';
  const seeMoreLabel = step
    ? displayed.length < entries.length
      ? moreLabel
      : lessLabel
    : listExpanded
      ? lessLabel
      : moreLabel;
  /* 26 Oct / 12 Nov song detail: All → SEE MORE; other tab → Explore {theme} + redirect.
     18 Nov — footer match top chips: translit roman, translation italic only. */
  const songDetailFooterHref =
    songDetailFooter && activeKeywordId !== 'all' && themeFooterName
      ? withAppBasePath(`/searche?search=${encodeURIComponent(themeFooterName)}`)
      : null;

  const allEntries = useMemo(() => buildExploreEntries(data, 'all'), [data]);

  /* Dec 1 client — drop the | danda when the next keyword wraps to a new line
     (no orphan pipe at the end of line 1 / leading pipe on line 2). */
  useLayoutEffect(() => {
    if (!songDetailFooter) return;
    const row = themesRef.current;
    if (!row) return;

    const syncWrapSeps = () => {
      const seps = row.querySelectorAll<HTMLElement>('[data-explore-sep]');
      seps.forEach((sep) => {
        const prev = sep.previousElementSibling as HTMLElement | null;
        const next = sep.nextElementSibling as HTMLElement | null;
        const wraps = !!(prev && next && prev.offsetTop !== next.offsetTop);
        sep.classList.toggle('is-wrap-break', wraps);
        sep.setAttribute('aria-hidden', wraps ? 'true' : 'false');
      });
    };

    syncWrapSeps();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncWrapSeps) : null;
    ro?.observe(row);
    window.addEventListener('resize', syncWrapSeps);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncWrapSeps);
    };
  }, [songDetailFooter, keywords, activeKeywordId]);

  if (!keywords.length && !allEntries.length) return null;

  return (
    <section className={`explore-section ${className}`.trim()}>
      <h2 className="explore-title">Explore</h2>

      <div
        ref={themesRef}
        className={`explore-themes${songDetailFooter ? ' explore-themes--flow-sep' : ''}`}
        role="tablist"
        aria-label="Explore themes"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeKeywordId === 'all'}
          className={`explore-theme${activeKeywordId === 'all' ? ' active' : ''}`}
          onClick={() => setActiveKeywordId('all')}
        >
          <span className="explore-theme-mark">All</span>
        </button>
        {keywords.map((kw) => (
          <Fragment key={kw.id}>
            {songDetailFooter ? (
              <span className="explore-theme-sep explore-theme-sep--flow" data-explore-sep>
                |
              </span>
            ) : null}
            <button
              type="button"
              role="tab"
              aria-selected={activeKeywordId === kw.id}
              className={`explore-theme explore-theme--chip${activeKeywordId === kw.id ? ' active' : ''}`}
              onClick={() => setActiveKeywordId(kw.id)}
            >
              <span className="explore-theme-mark">
                <span className="explore-theme-translit">{kw.transliteration}</span>
                {kw.translation ? (
                  <>
                    {' '}
                    <span className="explore-theme-translation">{kw.translation}</span>
                  </>
                ) : null}
              </span>
            </button>
          </Fragment>
        ))}
      </div>

      <div className="explore-list">
        {displayed.length ? (
          displayed.map((entry, idx) => {
            const { bucket, item, formatTag } = entry;
            const relKey = entryKey(entry, idx);
            const title = getExploreItemTitle(item, bucket);
            const subtitle = getExploreItemSubtitle(item, bucket, title);
            const descPlain = getExploreItemDescription(item, bucket);
            const expanded = !!expandedRows[relKey];
            const newlineCount = (descPlain.match(/\n/g) || []).length;
            const needsClamp = descPlain.length > 140 || newlineCount >= 2;
            const detailHref = getRelatedDetailHref(bucket, item);
            const thumb = resolveCmsAssetUrl(
              item.thumbnailUrl || item.thumbnail_url || item.thumbnailUrl
            );

            const inner = (
              <>
                <div className="explore-thumb">
                  {thumb ? <img src={thumb} alt={title} /> : null}
                </div>
                <div className="explore-body">
                  <div className="explore-titlerow">
                    <span className="explore-itemtitle">{title}</span>
                    {subtitle ? (
                      <span className="explore-itemsubtitle">{subtitle}</span>
                    ) : null}
                  </div>
                  {clampLines ? (
                    <p
                      className="explore-itemdesc explore-itemdesc--clamped"
                      style={{ WebkitLineClamp: clampLines }}
                    >
                      {descPlain}
                    </p>
                  ) : (
                    <p className="explore-itemdesc">
                      {needsClamp && !expanded
                        ? truncateAtWord(descPlain, 140)
                        : descPlain}
                      {needsClamp ? (
                        <button
                          type="button"
                          className="explore-readmore"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setExpandedRows((prev) => ({
                              ...prev,
                              [relKey]: !prev[relKey],
                            }));
                          }}
                        >
                          {expanded ? ' read less' : '...more'}
                        </button>
                      ) : null}
                    </p>
                  )}
                  <div
                    className={`explore-format${
                      bucket === 'reflections' ? ' explore-format--reflection' : ''
                    }`}
                  >
                    {bucket === 'reflections' && formatTag.startsWith('REFLECTION ') ? (
                      <>
                        REFLECTION <em>{formatTag.slice('REFLECTION '.length)}</em>
                      </>
                    ) : (
                      formatTag
                    )}
                  </div>
                </div>
              </>
            );

            return detailHref ? (
              <Link
                key={relKey}
                href={withAppBasePath(detailHref)}
                className="explore-item explore-item--link"
              >
                {inner}
              </Link>
            ) : (
              <div key={relKey} className="explore-item">
                {inner}
              </div>
            );
          })
        ) : (
          <div className="explore-empty">No related items.</div>
        )}
      </div>

      {showSeeMore || songDetailFooterHref ? (
        songDetailFooterHref ? (
          <Link href={songDetailFooterHref} className="explore-seemore explore-seemore--theme">
            Explore{' '}
            {activeKeyword?.transliteration ? (
              <span className="explore-seemore-translit">{activeKeyword.transliteration}</span>
            ) : null}
            {activeKeyword?.translation ? (
              <>
                {' '}
                <em className="explore-seemore-translation">{activeKeyword.translation}</em>
              </>
            ) : null}
          </Link>
        ) : (
          <button
            type="button"
            className="explore-seemore"
            onClick={() => {
              if (step) {
                if (displayed.length < entries.length) {
                  setVisibleCount((count) =>
                    Math.min(count + step, Math.max(entries.length, initialCount))
                  );
                } else {
                  setVisibleCount(initialCount);
                }
                return;
              }
              setListExpanded((v) => !v);
            }}
          >
            {songDetailFooter && activeKeywordId === 'all' ? 'SEE MORE' : seeMoreLabel}
          </button>
        )
      ) : null}
    </section>
  );
}
