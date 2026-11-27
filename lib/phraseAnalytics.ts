export const ANALYTICS_CONSENT_KEY = 'anagram-analytics-consent';

type PhraseEvent = 'phrase_results_found' | 'phrase_no_results' | 'phrase_search_limited'
  | 'phrase_search_error' | 'phrase_result_copied';

export function trackPhraseEvent(name: PhraseEvent) {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(ANALYTICS_CONSENT_KEY) !== 'accepted') return;
    const { gtag } = window as Window & {
      gtag?: (command: 'event', name: PhraseEvent, params: Record<string, string>) => void;
    };
    // Shared puzzle URLs can contain names and clues.
    gtag?.('event', name, {
      page_location: window.location.origin + window.location.pathname,
      page_referrer: '',
    });
  } catch {
    // Storage restrictions or blocked analytics must not interrupt solving.
  }
}
