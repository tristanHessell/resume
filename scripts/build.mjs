// Renders src/resume.json to a static page in dist/, so the full resume is
// readable without JavaScript, then makes the PDF and link preview image from it.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { duration } from '../src/duration.js';
import { renderFiles } from './render.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const resume = JSON.parse(await readFile(new URL('src/resume.json', root), 'utf8'));

// Browsers may reuse a cached file for 10 minutes on GitHub Pages. Changing the
// address with the content stops a new page from using old styles or scripts.
const versioned = (name, content) =>
  `${name}?v=${createHash('sha256').update(content).digest('hex').slice(0, 10)}`;
const source = (name) => readFile(new URL(`src/${name}`, root), 'utf8');
const styles = await source('styles.css');
const script = await source('main.js');

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (items, render) => (items ?? []).map(render).join('\n');

const formatDate = (value) => {
  if (!value.includes('-')) return value;
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}-01T00:00:00Z`));
};
const time = (value) =>
  value ? `<time datetime="${esc(value)}">${esc(formatDate(value))}</time>` : 'Present';
const dates = ({ start, end }) =>
  `${time(start)} <span aria-hidden="true">–</span><span class="visually-hidden">to</span> ${time(end)}`;

// Decorative: the name is always next to it, so screen readers skip it.
const logo = (file) =>
  file ? `<img class="logo" src="logos/${esc(file)}" alt="" width="48" height="48">` : '';

// Not decorative: the heading next to it names the sport, not the gym.
const gymLogo = (g) =>
  `<img class="logo wide" src="logos/${esc(g.logo)}" alt="${esc(g.name)}" width="790" height="298">`;

// Web only. Holds its place at the top until there is a photo to show.
const photo = resume.photo
  ? `<img class="photo web-only" src="${esc(resume.photo)}" alt="${esc(resume.name)}" width="192" height="192">`
  : '<p class="photo web-only">Photo to-do</p>';

const highlights = (items) =>
  items?.length ? `<ul class="highlights">${list(items, (h) => `<li>${esc(h)}</li>`)}</ul>` : '';

// Extra detail for the web page only: it expands on screen and is left out of the PDF.
const more = (items, about) =>
  items?.length ? `<details class="more">
            <summary>More detail<span class="visually-hidden"> about ${esc(about)}</span></summary>
            ${highlights(items)}
          </details>` : '';

// Print hides "web-only" entries, so the PDF can stay at one page.
const jobClass = (inPdf) => (inPdf ? 'job' : 'job web-only');

// Roles are listed newest first, but a promotion reads oldest to newest.
// Wide screens show one line; phones stack the titles, so the arrow stays with the
// earlier one and turns to point down at the promotion.
const promotions = (roles) => roles.map((r) => esc(r.title)).reverse()
  .map((title, i, { length }) => `<span class="role">${title}${i < length - 1 ? '<span class="visually-hidden"> promoted to</span> <span class="arrow" aria-hidden="true">→</span>' : ''}</span>`)
  .join(' ');

// One entry per company, covering the whole time there.
const job = (j) => {
  const start = j.roles.at(-1).start;
  const { end } = j.roles[0];
  return `
      <article class="${jobClass(j.pdf ?? true)}">
        <div class="company">
          ${logo(j.logo)}
          <h3>${esc(j.company)}</h3>
          ${j.about ? `<p>${esc(j.about)}</p>` : ''}
        </div>
        <div class="entry">
          <h4>${promotions(j.roles)}</h4>
          <p class="when">${dates({ start, end })}
            ${end ? `<span class="length">${duration(start, end)}</span>` : ''}
          </p>
          ${highlights(j.roles.flatMap((r) => r.highlights ?? []))}
          ${more(j.roles.flatMap((r) => r.more ?? []), j.company)}
        </div>
      </article>`;
};

// Web only, like all "more" detail. The years show there is no gap without opening it.
const earlierJobs = (jobs) => {
  if (!jobs?.length) return '';
  const roles = jobs.flatMap((j) => j.roles);
  const from = roles.map((r) => r.start).sort()[0].slice(0, 4);
  const to = roles.map((r) => r.end).sort().at(-1).slice(0, 4);
  return `
      <details class="more earlier-jobs">
        <summary>Earlier roles, ${from} to ${to}</summary>${list(jobs, job)}
      </details>`;
};

// Inlined so the icons take the text colour in each theme.
const icons = Object.fromEntries(await Promise.all(['sun.svg', 'moon.svg', ...resume.links.map((l) => l.icon)].map(async (icon) =>
  [icon, (await readFile(new URL(`src/icons/${icon}`, root), 'utf8')).trim()])));

// An icon on screen. Paper can't be clicked, so print adds the address.
const link = (l) => `<li><a href="${esc(l.url)}" title="${esc(l.label)}">${icons[l.icon]}<span class="visually-hidden">${esc(l.label)}</span><span class="address">${esc(l.url.replace(/^(mailto:|https:\/\/(www\.)?)|\/$/g, ''))}</span></a></li>`;

const pdf = `${resume.name.toLowerCase().replaceAll(' ', '-')}-resume.pdf`;
const pageTitle = `${resume.name} – ${resume.headline}`;

const currentJob = resume.experience.find((j) => j.roles.some((r) => !r.end));
const currentRole = currentJob?.roles.find((r) => !r.end);

// Tells search engines and AI tools who the page is about. The email address is left out
// because spam bots read this too, and it is already on the page for people.
const structuredData = (modified) => JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  url: resume.url,
  dateModified: modified,
  mainEntity: {
    '@type': 'Person',
    name: resume.name,
    url: resume.url,
    jobTitle: currentRole?.title ?? resume.headline,
    description: resume.summary,
    homeLocation: { '@type': 'Place', name: resume.location },
    worksFor: currentJob && { '@type': 'Organization', name: currentJob.company },
    alumniOf: resume.education.map((e) => ({ '@type': 'CollegeOrUniversity', name: e.institution })),
    knowsAbout: resume.skills?.length ? resume.skills : undefined,
    sameAs: resume.links.map((l) => l.url).filter((url) => url.startsWith('https:')),
  },
}).replaceAll('<', '\\u003c');

const card = `
  <dialog class="card-dialog" id="card" aria-label="Business card" closedby="any">
    <div class="card">
      <div class="face front">
        <p class="card-name">${esc(resume.name)}</p>
        <div>
          <p class="card-title">${esc(currentRole?.title ?? resume.headline)}</p>
          <p>${currentJob ? `${esc(currentJob.company)}, ` : ''}${esc(resume.location)}</p>
        </div>
      </div>
      <div class="face back" inert>
        <ul class="card-facts" role="list">${list(resume.card.back, (f) => `<li>${esc(f)}</li>`)}</ul>
        <div class="belt card-belt" data-belt="black" aria-hidden="true"></div>
        <ul class="card-links" role="list">${list(resume.links, (l) => `<li><a href="${esc(l.url)}">${esc(l.label)}</a></li>`)}</ul>
      </div>
    </div>
    <div class="card-controls">
      <button type="button" class="button" data-flip aria-pressed="false">Flip</button>
      <button type="button" class="button" data-close>Close</button>
    </div>
  </dialog>`;

const belt = (b) => `
          <li>
            <span class="belt" data-belt="${esc(b.belt.toLowerCase())}" aria-hidden="true"></span>
            <span class="belt-name">${esc(b.belt)} belt</span>
            ${b.date ? `<span class="when">${/^\d/.test(b.date) ? time(b.date) : esc(b.date)}</span>` : ''}
            ${b.gym ? `<span class="gym">${esc(b.gym)}</span>` : ''}
          </li>`;

// The current belt (first in the list) always shows; the earlier ones expand.
const belts = (items) => `<ol class="belts current-belt" role="list">${belt(items[0])}
          </ol>
          ${items.length > 1 ? `<details class="more earlier-belts">
            <summary>Earlier belts</summary>
            <ol class="belts" role="list">${list(items.slice(1), belt)}
            </ol>
          </details>` : ''}`;

// Laid out like a job: the dates go under the logo, with the role beside them.
const sport = (s) => `
      <article class="${jobClass(s.pdf ?? true)}">
        <div class="company">
          ${s.gym ? gymLogo(s.gym) : ''}
          <h3>${esc(s.name)}</h3>
          ${s.about ? `<p>${esc(s.about)}</p>` : ''}
        </div>
        ${s.role ? `<div class="entry">
          <h4>${esc(s.role)}</h4>
          <p class="when">${dates(s)}</p>
          ${s.belts?.length ? belts(s.belts) : ''}
          ${highlights(s.highlights)}
          ${more(s.more, s.name)}
        </div>` : `${highlights(s.highlights)}${more(s.more, s.name)}`}
      </article>`;

// Every change is published by a build, so the build time is the last update.
const now = new Date();
const updated = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  timeZone: 'Australia/Sydney', timeZoneName: 'short',
}).format(now);

const html = `<!doctype html>
<html lang="en-AU">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(resume.summary)}">
  <link rel="canonical" href="${esc(resume.url)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_AU">
  <meta property="og:url" content="${esc(resume.url)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(resume.summary)}">
  <meta property="og:image" content="${esc(new URL('preview.png', resume.url))}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(`Business card for ${pageTitle}`)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="color-scheme" content="light dark">
  <script type="application/ld+json">${structuredData(now.toISOString())}</script>
  <script>
    // Runs before first paint so a saved theme never flashes the wrong colours.
    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
    } catch {}
  </script>
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${versioned('styles.css', styles)}">
  <script type="module" src="${versioned('main.js', script)}"></script>
</head>
<body>
  <a class="skip" href="#main">Skip to main content</a>
  <header>
    <label class="theme" hidden>
      <input type="checkbox" role="switch" aria-label="Dark theme">
      <span class="track">${icons['sun.svg']}${icons['moon.svg']}</span>
    </label>
    ${photo}
    <h1>${esc(resume.name)}</h1>
    <p class="headline">${esc(resume.headline)}, ${esc(resume.location)}</p>
    <p class="summary">${esc(resume.summary)}</p>
    <div class="actions">
      <a class="button" href="${esc(pdf)}" download>Download PDF</a>
      <button type="button" class="button card-open" aria-haspopup="dialog" hidden>View as business card</button>
      <ul class="links" role="list">
        ${list(resume.links, link)}
      </ul>
    </div>
  </header>
  <main id="main" tabindex="-1">
    <section aria-labelledby="experience">
      <h2 id="experience"><span class="print-only">Selected </span>Experience</h2>${list(resume.experience, job)}${earlierJobs(resume.earlierExperience)}
    </section>
    ${resume.sport?.length ? `<section aria-labelledby="sport">
      <h2 id="sport">The Important Stuff</h2>${list(resume.sport, sport)}
    </section>` : ''}
    ${resume.skills?.length ? `<section aria-labelledby="skills">
      <h2 id="skills">Skills</h2>
      <ul class="skills" role="list">${list(resume.skills, (s) => `<li>${esc(s)}</li>`)}</ul>
    </section>` : ''}
    <section aria-labelledby="education">
      <h2 id="education">Education</h2>
      ${list(resume.education, (e) => `<article class="job">
        <div class="company">
          ${logo(e.logo)}
          <h3>${esc(e.institution)}</h3>
        </div>
        <div class="entry">
          <h4>${esc(e.qualification)}</h4>
          <p class="when">${dates(e)}</p>
        </div>
      </article>`)}
    </section>
  </main>
  <footer>
    <p>Last updated <time datetime="${now.toISOString()}">${esc(updated)}</time></p>
  </footer>${card}
</body>
</html>
`;

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await writeFile(new URL('index.html', dist), html);
await writeFile(new URL('styles.css', dist), styles);
await writeFile(new URL('main.js', dist), script);
await cp(new URL('src/favicon.svg', root), new URL('favicon.svg', dist));
if (resume.photo) await cp(new URL(`src/${resume.photo}`, root), new URL(resume.photo, dist));
await cp(new URL('src/logos/', root), new URL('logos/', dist), { recursive: true });
const font = new URL('node_modules/@fontsource-variable/atkinson-hyperlegible-next/', root);
await cp(new URL('files/atkinson-hyperlegible-next-latin-wght-normal.woff2', font), new URL('font.woff2', dist));
await cp(new URL('LICENSE', font), new URL('font-LICENSE.txt', dist));
await renderFiles(dist, pdf);
console.log('Built dist/');
