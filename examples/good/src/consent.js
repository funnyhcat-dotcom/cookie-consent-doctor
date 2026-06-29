const consentVersion = '2026-06';
const stored = localStorage.getItem('cookie_consent');
function hasConsent(kind) {
  const consent = JSON.parse(localStorage.getItem('cookie_consent') || '{}');
  return consent.version === consentVersion && consent[kind] === true;
}
function loadAnalytics() {
  if (!hasConsent('analytics')) return;
  gtag('consent', 'update', { analytics_storage: 'granted' });
  const script = document.createElement('script');
  script.src = 'https://www.googletagmanager.com/gtag/js?id=G-ABCDE12345';
  document.head.appendChild(script);
}
document.getElementById('accept-all').addEventListener('click', () => {
  localStorage.setItem('cookie_consent', JSON.stringify({ version: consentVersion, necessary: true, analytics: true, marketing: true, preferences: true }));
  loadAnalytics();
});
document.getElementById('reject-all').addEventListener('click', () => {
  localStorage.setItem('cookie_consent', JSON.stringify({ version: consentVersion, necessary: true, analytics: false, marketing: false, preferences: false }));
});
document.getElementById('manage-cookies').addEventListener('click', () => {
  localStorage.removeItem('cookie_consent'); // withdraw consent / change consent / revoke consent
  document.getElementById('cookie-banner').focus(); // keyboard focus handling
});
if (stored) loadAnalytics();
