'use client';

/**
 * Dec 1 / Dec 9 — All Songs background parallax as ONE layer (marble + tamburas
 * stay locked together in the composite).
 *
 * Client ratio 1 : 0.75 means: when the page scrolls 0.75, the bg moves 1
 * → bg runs a bit faster than the content (Stellar ratio = 1 / 0.75).
 *   backgroundPositionY = -(scrollY * (ratio - 1))
 *
 * PREV: split marble@0.75 + tamburas@1 (bg lagged / felt slower). Before that:
 * flat `RepeatingPageBackground` with no parallax.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  measurePageBackgroundHeight,
  resolvePageFooter,
} from '@/lib/measurePageBackgroundHeight';
import { withAppBasePath } from '@/lib/resolveCmsAssetUrl';

const COMPOSITE_URL = withAppBasePath(
  '/songs-assets/songs-bg-composite-mirror.png',
);

/** Design artboard width for tile aspect. */
const ARTBOARD_W = 1440;
/** Mirrored composite strip height (2 × 3900 module). */
const COMPOSITE_MIRROR_H = 7800;

/**
 * Bg : scroll = 1 : 0.75 → Stellar background-ratio = 1/0.75.
 * Ratio > 1 → pattern rushes past faster than the page content.
 */
const BG_STELLAR_RATIO = 1 / 0.75;

type SongsListingBackgroundProps = {
  containerRef: RefObject<HTMLElement | null>;
};

export default function SongsListingBackground({
  containerRef,
}: SongsListingBackgroundProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [bgHeight, setBgHeight] = useState(0);
  const [tileH, setTileH] = useState(0);
  const [showArt, setShowArt] = useState(false);

  const measure = useCallback(() => {
    const shell = containerRef.current;
    if (!shell) return;
    setBgHeight(measurePageBackgroundHeight(shell));
    const w = shell.clientWidth || window.innerWidth;
    const scale = Math.min(w, ARTBOARD_W) / ARTBOARD_W;
    setTileH(Math.max(1, Math.ceil(COMPOSITE_MIRROR_H * scale) + 4));
  }, [containerRef]);

  useEffect(() => {
    const reveal = () => setShowArt(true);
    if (document.readyState === 'complete') reveal();
    else window.addEventListener('load', reveal, { once: true });
    return () => window.removeEventListener('load', reveal);
  }, []);

  useEffect(() => {
    const shell = containerRef.current;
    if (!shell) return;
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(shell);
    const main = shell.querySelector('main');
    if (main instanceof HTMLElement) ro.observe(main);
    const footer = resolvePageFooter(shell);
    if (footer) ro.observe(footer);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [containerRef, measure]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let ticking = false;
    const applyOffset = () => {
      ticking = false;
      const el = sheetRef.current;
      if (!el) return;
      /* Stellar: bg moves faster when ratio > 1.
         scroll 0.75 → offset = 0.75 * (4/3 - 1) = 0.25; visual bg≈1 vs scroll 0.75. */
      const offset = window.scrollY * (BG_STELLAR_RATIO - 1);
      el.style.backgroundPositionY = `${-offset}px`;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(applyOffset);
      }
    };

    applyOffset();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [showArt]);

  if (bgHeight <= 0 || tileH <= 0) return null;

  return (
    <div
      className="cl-songs-bg-layers"
      style={{ height: bgHeight }}
      aria-hidden
    >
      {showArt ? (
        <div
          ref={sheetRef}
          className="cl-songs-bg-sheet"
          style={{
            backgroundImage: `url(${COMPOSITE_URL})`,
            backgroundSize: `100% ${tileH}px`,
          }}
        />
      ) : null}
    </div>
  );
}
