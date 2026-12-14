# Bookweb

Bookweb puts the PDFs and EPUBs on your computer onto a 3D shelf. Pick up a book, turn the pages and leave a bookmark for your next visit.

To follow a book through the app, start with `app/importer.ts` and `app/library.ts`. The reading annotations live in `app/notes.ts`. Keep using the same browser profile and port so you can find your shelf again.

## Run locally

Use Node.js 24 or newer and npm. Run `npm ci`, then `npm run dev -- --hostname 127.0.0.1 --port 3103`. Open http://127.0.0.1:3103. For production, run `npm run build` and `npm start -- --hostname 127.0.0.1 --port 3103`.

Use **Add book** to import an unlocked PDF or EPUB. Click a book to inspect it, drag to rotate it, and click again to read. Imported books and reading data stay in the browser profile for the current origin, including the port.

The repository includes three illustrated sample books. The optional PowerShell script `import-nvc.ps1` prepares a local starter from a personal copy of Nonviolent Communication. Run it with the EPUB path before starting or building. Its output under `public/nvc` is ignored by Git but served by Next.js. Exclude that folder from public deployments.

## Checks

With Chrome installed and the app running on port 3103, run `npm test` for layout, PDF recovery and removal checks. The extended scripts `check-reader.mjs`, `test-tools.mjs` and `test-import.mjs` expect the optional local starter. For import tests set `NVC_EPUB` to the local EPUB path. Generated screenshots are ignored.

The sample artwork uses public-domain works by Hokusai, Klimt and Van Gogh from Wikimedia Commons. The bundled StPageFlip browser script is distributed with its license in `public/page-flip-LICENSE.txt`.
