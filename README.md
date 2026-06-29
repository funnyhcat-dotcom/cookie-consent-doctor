# cookie-consent-doctor

[![CI](https://github.com/funnyhcat-dotcom/cookie-consent-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/funnyhcat-dotcom/cookie-consent-doctor/actions/workflows/ci.yml)
[![runtime](https://img.shields.io/badge/runtime-node%2018%2B-brightgreen)](https://nodejs.org/)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

`cookie-consent-doctor` is a zero-dependency CLI that audits frontend projects for cookie consent hygiene.

It checks for practical consent UX and implementation gaps:

- cookie banner / consent notice
- accept and reject actions
- manage preferences / cookie settings
- withdraw or change consent entry point
- privacy policy or cookie policy link
- consent persistence
- categories such as necessary, analytics, marketing, preferences
- analytics/marketing trackers gated behind consent
- default denied consent mode in strict mode
- consent/policy versioning
- accessibility hints for the banner/dialog
- placeholder text and accidental secret-like values

## Quick start

```bash
npx cookie-consent-doctor . --profile strict --fail-on-warning
```

Or from source:

```bash
npm install
npm run check
node bin/cookie-consent-doctor.js examples/good --profile strict
```

## CLI

```text
cookie-consent-doctor <site-dir> [options]

Options:
  --profile <basic|strict>       Audit profile (default: basic)
  --format <text|json|markdown>  Output format (default: text)
  --fail-on-error                Exit non-zero when errors are found
  --fail-on-warning              Exit non-zero on warnings or errors
```

## Why people use it

Cookie consent bugs are easy to miss: analytics loads before consent, there is no reject button, or users cannot change their choice later. This tool catches those issues in a fast local or CI check.

## Exit codes

- `0`: audit completed and passed selected failure mode
- `1`: audit completed but failed `--fail-on-error` or `--fail-on-warning`
- `2`: invalid CLI usage or unreadable directory
