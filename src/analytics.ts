/**
 * Google Analytics 4 with Consent Mode v2.
 *
 * - Only runs on the production domain, so local/dev traffic never reaches GA.
 * - Ads storage is always denied (the site runs no ads).
 * - Analytics storage: denied by default for visitors in the EEA, UK and Switzerland
 *   until they accept; granted elsewhere unless the visitor rejects in the banner.
 * - Every event carries the active language. If GA is blocked, calls are no-ops.
 */
const GA_MEASUREMENT_ID = 'G-TWFP749YQL';
const PRODUCTION_HOSTS = ['devros.ai', 'www.devros.ai'];
const CONSENT_KEY = 'devros-consent';

type Consent = 'granted' | 'denied';
type EventParams = Record<string, string | number | boolean>;

// EEA countries + UK + Switzerland (ISO 3166-1 alpha-2)
const CONSENT_REQUIRED_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IE', 'IT',
  'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'GB', 'CH',
];

declare global {
  interface Window {
    dataLayer: unknown[];
  }
}

let enabled = false;

function gtag(..._args: unknown[]): void {
  // gtag.js expects the raw `arguments` object, not an array
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
}

function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function saveConsent(value: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* storage unavailable — the banner will just show again next visit */
  }
}

function setConsent(value: Consent): void {
  saveConsent(value);
  if (enabled) gtag('consent', 'update', { analytics_storage: value });
}

/** Shows the consent banner until the visitor chooses. */
function initBanner(): void {
  const banner = document.getElementById('consent');
  if (!banner || readConsent()) return;

  banner.hidden = false;
  banner.addEventListener('click', (event: MouseEvent) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-consent]');
    const choice = button?.dataset.consent;
    if (choice !== 'granted' && choice !== 'denied') return;
    setConsent(choice);
    banner.hidden = true;
  });
}

export function initAnalytics(): void {
  initBanner();
  if (!PRODUCTION_HOSTS.includes(location.hostname)) return;

  enabled = true;
  window.dataLayer = window.dataLayer || [];

  const denyAds = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  gtag('consent', 'default', { ...denyAds, analytics_storage: 'granted' });
  gtag('consent', 'default', {
    ...denyAds,
    analytics_storage: 'denied',
    region: CONSENT_REQUIRED_REGIONS,
    wait_for_update: 500,
  });

  const stored = readConsent();
  if (stored) gtag('consent', 'update', { analytics_storage: stored });

  gtag('js', new Date());
  gtag('config', GA_MEASUREMENT_ID);

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
}

export function track(event: string, params: EventParams = {}): void {
  if (!enabled) return;
  try {
    gtag('event', event, { lang: document.documentElement.lang, ...params });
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

    if (href.includes('calendly.com')) track('book_consultation');
    else if (href.startsWith('mailto:')) track('email_click');
    else if (href === '#contact') {
      track('lets_talk_click', { click_location: link.closest('#nav') ? 'nav' : 'hero' });
    }
  });
}
