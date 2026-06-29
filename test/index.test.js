import test from 'node:test';
import assert from 'node:assert/strict';
import { auditCookieConsent, extractTrackerHints, formatReport, walkFiles } from '../src/index.js';

test('extracts tracker hints', () => {
  assert.deepEqual(extractTrackerHints("gtag('config','G-ABC123'); fbq('init')"), ['Google Analytics', 'Meta Pixel']);
});

test('walks files', () => {
  const files = walkFiles('examples/good');
  assert.ok(files.some(f => f.endsWith('index.html')));
});

test('passes strict good site', () => {
  const report = auditCookieConsent('examples/good', { profile: 'strict', failOnWarning: true });
  assert.equal(report.ok, true);
  assert.equal(report.grade, 'A');
  assert.ok(report.trackers.includes('Google Analytics'));
});

test('fails bad site', () => {
  const report = auditCookieConsent('examples/bad', { profile: 'basic' });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /no cookie consent banner/i);
  assert.match(report.errors.join('\n'), /reject/i);
  assert.match(report.errors.join('\n'), /privacy policy/i);
});

test('formats reports', () => {
  const report = auditCookieConsent('examples/good');
  assert.doesNotThrow(() => JSON.parse(formatReport(report, 'json')));
  assert.match(formatReport(report, 'markdown'), /Cookie Consent Doctor Report/);
});
