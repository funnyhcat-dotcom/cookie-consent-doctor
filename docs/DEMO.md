# Demo

```bash
node bin/cookie-consent-doctor.js examples/good --profile strict
node bin/cookie-consent-doctor.js examples/bad --fail-on-error
node bin/cookie-consent-doctor.js examples/good --format markdown
```

Use it in CI to catch frontend projects where analytics loads before consent, reject buttons are missing, privacy links are missing, or users cannot change consent later.
