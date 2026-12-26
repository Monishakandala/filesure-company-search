# Company Search

A responsive company directory built for the FileSure take-home assessment. It uses the supplied fictional company register and runs entirely in the browser.

## Run locally

Install Node.js 20 or newer, then open a terminal in this folder.

```sh
npm run dev
```

Open `http://127.0.0.1:5173`. No package installation is required. To use a different port, set the `PORT` environment variable.

```sh
npm test
npm run build
npm run preview
```

The build produces a static site in `dist/`. The preview command serves that build locally.

## Features

- Search current names, previous names, and company numbers.
- Tolerate spelling errors and adjacent swapped letters. Exact matches rank first.
- Filter by state and status, sort results, and browse pages of 12 companies.
- Compare similar names using the company number, state, status, incorporation date, and paid-up capital.
- See guidance when there are no matches and reset the filters.
- Use the page on a phone or desktop, with keyboard focus indicators and a slash shortcut to focus search.
- Share a search using the URL query parameters.

## How it works

`src/search.js` parses CSV data, normalizes names and common company suffixes, and ranks exact, prefix, and typo-tolerant matches. It uses an edit distance that counts adjacent swaps as one edit. Previous-name matches are labelled. The company index is created once after loading the CSV.

`src/app.js` handles the interface, filters, pagination, and URL state. It inserts data as text to avoid treating company names as HTML. `assets/styles.css` contains the responsive styles.

The 600-row dataset is small enough for local browser search. This keeps the deployment simple and makes searches usable without a separate API. A larger or private register would need server-side search and access controls.

## Test

Run `npm test` for tests covering the supplied data, CSV parsing, normalization, spelling errors, previous names, company numbers, filtering, empty queries, and sorting. Run `npm run build` to verify the static output.

## Deploy

1. Push this folder to a public GitHub repository after checking that it contains only material intended for publication.
2. Import the repository into Vercel or Netlify. Use `npm run build` as the build command and `dist` as the output directory. Configuration files are included.
3. Open the deployed URL in a private browser window and test a name, a typo, a previous name, a company number, and filters.

GitHub Pages can also serve the contents of `dist/`. All app paths are relative, so a repository subdirectory is supported.

## Assessment submission

The FileSure form requires all four items by **29 December 2026, 11:59 PM IST**.

1. The publicly accessible live website URL.
2. The public GitHub repository URL with all source files.
3. AI conversation share links, one per line, up to 10. Export the complete original conversations as Markdown into `ai-chats/` and check that your prompts are present. Do not replace exports with AI-written summaries. Review the conversations for private information before sharing.
4. A video URL from YouTube (unlisted), Loom, or Google Drive with link access. Aim for five minutes and stay under ten. Show your screen, face, and voice.

In the video, demonstrate searches and filters, explain your decisions and how you directed the AI, and describe a real AI error and how you corrected it. Speak in your own words without reading a script.

Check all links without signing in. Complete the two declarations only if true. The form accepts one submission.
