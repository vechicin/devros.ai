/**
 * Thin wrapper around Umami (loaded in index.html). Every event carries the
 * active language. If the tracker is blocked or fails to load, calls are no-ops.
 */
type EventData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (event: string, data?: EventData) => void };
  }
}

export function track(event: string, data: EventData = {}): void {
  try {
    window.umami?.track(event, { lang: document.documentElement.lang, ...data });
  } catch {
    /* analytics must never break the page */
  }
}

/** Conversion clicks: Calendly, email, and "Let's talk" (hero hotspot or nav pill). */
export function initConversionTracking(): void {
  document.addEventListener('click', (event: MouseEvent) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') ?? '';

    if (href.includes('calendly.com')) track('Book Consultation');
    else if (href.startsWith('mailto:')) track('Email Click');
    else if (href === '#contact') {
      track('Lets Talk Click', { location: link.closest('#nav') ? 'nav' : 'hero' });
    }
  });
}
