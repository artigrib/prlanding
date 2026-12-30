// Funnel events for /assets/track.js (consent-gated; docs/analytics/events.md) from the catalogue simulations.
// Calls made before track.js has loaded wait in window.prTrackQ. Never throws, does nothing without a window (node).
export function track(name, props, opts) {
  try {
    if (typeof window === 'undefined') return;
    (window.prTrackQ = window.prTrackQ || []).push([name, props, opts]);
  } catch (e) { /* analytics never breaks the sim */ }
}
