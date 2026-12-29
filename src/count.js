/* Tells the site that something happened: which page, and which of five things. Never who, and never anything from a trip.
   Off unless the site was built with COUNT_VISITS on, and for anyone whose browser asks not to be tracked. */
const built = typeof __COUNT_VISITS__ !== 'undefined' && __COUNT_VISITS__;
/** Is this site counting at all? The page says so when it is. */
export const counting = built;
export const pageOf = path => path.split('/')[1] || 'front';
/** Which counts one page load adds. A reload or the back button adds none; a visit is an arrival from anywhere else. */
export const arrival = (type, from, origin) => type === 'reload' || type === 'back_forward' ? [] : from && from.startsWith(origin + '/') ? ['open'] : ['visit', 'open'];
export function count(what) {
  if (!built || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  try { navigator.sendBeacon('/count', new URLSearchParams({ page: pageOf(location.pathname), what })); } catch { }
}
if (built) for (const what of arrival(performance.getEntriesByType('navigation')[0]?.type, document.referrer, location.origin)) count(what);
