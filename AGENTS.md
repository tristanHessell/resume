# Agent instructions

See `README.md` for the content format and commands.

## The web page holds the detail; the PDF is one A4 page

- Design the web page so more information can always be added. Keep it easy to skim: show the
  key points first and put extra detail behind native, keyboard-accessible `<details>`.
- The PDF must always be exactly one A4 page. It is a short version, not a copy of the page.
- In `src/resume.json`, `highlights` appear in both. `more` is only on the web page. Put new
  detail in `more` unless it has earned space in the PDF.
- `"pdf"` (true or false) on a job or sport chooses whether the PDF includes it.
- Give any new web-only section the `more` class, or hide it in the `@media print` styles.
- The build fails if the PDF is not one page. Fix that by choosing what to leave out. Don't
  remove the check, or shrink the text or margins to squeeze more in.
- After changing content or styles, build and look at both the page and the PDF in `dist/`.

## Content

- Never invent achievements, numbers, dates or quotes. Ask for them.
