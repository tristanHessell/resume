# resume

My resume in webpage form: a static, accessible page with light and dark themes,
published to https://tristanhessell.github.io/resume/.

## Updating the content

Edit `src/resume.json`. Dates are `YYYY-MM`, and `"end": null` means the role is current.
`highlights` (per role) and `skills` only appear on the page when they have entries.
The business card's front uses the current role; `card.back` lists what goes on its back.

## Development

```sh
npm install
npx playwright install chromium   # once, for the tests
npm start                         # build and serve at http://localhost:4173
npm test                          # accessibility, reflow, theme and keyboard checks
```

Pushing to `master` deploys through GitHub Actions. This needs **Settings → Pages →
Source** set to **GitHub Actions**, once.
