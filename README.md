# Job Application Tracker

A small Next.js site that shows every job I've applied to: status, what I submitted,
the job description and the gaps to prepare for. Data is read live from my
**Job Application Tracker** Google Sheet, so a new row in the sheet shows up on the
site after a page refresh — no rebuild needed.

## How it works

- `lib/sheet.ts` holds the sheet ID and reads the sheet as CSV in the browser.
- `app/page.tsx` renders the cards, filters and search.
- `.github/workflows/deploy.yml` builds a static export and deploys it to GitHub Pages on every push to `main`.

The sheet must be shared as **Anyone with the link can view**, or the site cannot read it.

## Run locally

```bash
npm install
npm run dev
```
