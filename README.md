# resume

My resume in webpage form: a static, accessible page with light and dark themes,
published to https://tristanhessell.github.io/resume/.

## Updating the content

Edit `src/resume.json`. Dates are `YYYY-MM`, and `"end": null` means the role is current.
`highlights` (per role) and `skills` only appear on the page when they have entries.
A company's `roles` go newest first. They show as one entry covering the whole time there, with an
arrow for each promotion (stacked on phones), so give a job that wasn't a promotion its own company entry.
`more` (per role or sport) is a list like `highlights`, but for the web page only: it sits behind
"More detail" and stays out of the PDF. The PDF must be one A4 page, so the build fails if it
runs over; move entries from `highlights` to `more` to fix it.
`earlierExperience` takes the same entries as `experience`, but they sit behind "Earlier roles" on
the web page and stay out of the PDF. Every role in it needs an `end`.
`"pdf": false` keeps any other job or sport out of the PDF.
Each of the `links` has an `icon`, which names a file in `src/icons/`. Use `fill="currentColor"` so it
suits both themes. The PDF prints the address beside it.
A `mailto:` link works too.
`photo` names a square image in `src/`, such as `"photo.jpg"`, shown at the top of the web page but not
in the PDF. While it is `null`, a "Photo to-do" placeholder holds the spot.
`logo` (per company or school) names a file in `src/logos/`; leave it out to show none.
Square icons that read on both light and dark backgrounds work best.
The business card's front uses the current role; `card.back` lists what goes on its back.

`sport` fills the section headed "The Important Stuff". Its `belts` takes entries like `{ "belt": "Purple", "gym": "Gym name", "date": "YYYY-MM" }` (white, blue,
purple, brown or black, newest first). The first one is always shown; the rest go in an expandable
"Earlier belts" list. A year alone works too, other text such as `To-do` shows as written, and `null` leaves the date off. `gym` is optional.
A sport's `role`, `start` and `end` work like a job's, and its belts show under the role.
A sport's own `gym` (`{ "name": …, "logo": … }`) shows a wide logo beside it, on a dark tile.

`url` is where the site is published; link previews need it. Each build also makes the
"Download PDF" file from the print styles, and `preview.png` (the image shown when the link is
shared) from the front of the business card.

Each build also adds structured data (schema.org JSON-LD) for search engines and AI tools, made from
`src/resume.json`. It leaves out the email address, to give spam bots one less place to find it.

The "Last updated" time at the bottom of the page and PDF is when the site was built, in Sydney time.

## Development

```sh
npm install
npx playwright install chromium   # once, for the build and tests
npm start                         # build and serve at http://localhost:4173
npm test                          # accessibility, reflow, theme and keyboard checks
```

Pushing to `master` deploys through GitHub Actions. This needs **Settings → Pages →
Source** set to **GitHub Actions**, once.
