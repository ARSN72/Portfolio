# Arshan Mansuri Portfolio

The portfolio opens in command-line mode at `/` or `?view=cli`. The graphical view is available at `?view=gui`. Both views read the content in `index.html`.

The terminal opens with startup messages followed by a browser device readout. Press any key (or select the prompt line below the coordinates) to continue, then run `help` to see the commands or `gui` to open the graphical view. Tab completes commands, categories, and file paths while keeping focus at the prompt. PageUp/PageDown (or Shift+↑/↓) scroll terminal output. Esc moves focus to the view switch.

The terminal includes a browser-local filesystem. Try `ls`, `cd /tmp`, `cat ~/projects.txt | grep -i android`, or `echo "hello" > note.txt`. Files created or changed in the shell last for the current page session. `about` and `whoami` show an ASCII portrait. The aliases `arsn`, `arshan`, and `ar$n` run `whoami` in any letter case.

The startup readout uses browser-reported information and automatically requests the visitor's public IP, network operator, and approximate location through [GeoJS](https://www.geojs.io/docs/v1/endpoints/geo/). The `ipinfo` command shows the same result and retries a failed lookup.

The navbar counts one visit per browser session. A first-party session cookie shares the total from that visit across tabs, reloads, and switches between CLI and GUI. Localhost previews use a separate total. If the counter service is unavailable, the navbar displays a dash. [Abacus counter API](https://v2.jasoncameron.dev/abacus/)

## Preview

Serve the repository root with a static HTTP server. If Python is installed, run `python -m http.server 8000` and open `http://localhost:8000/`.

## Update the portfolio

- When changing `styles.css`, `binary-skull.js`, `terminal-shell.js`, or `script.js`, update that file’s `?v=` value in `index.html` so browsers and Cloudflare fetch the new version.
- Edit the projects, experience, skills, certifications, writing, and contact details in `index.html`. Use each project card's `data-category` to assign its filters. Categories can be separated by spaces.
- Keep the full Markdown profile in `index.md` and the short link directory in `llms.txt` in sync when portfolio facts or links change.
- Edit `resume.html` and print it to PDF (A4, headers and footers off). Save it as `CV_ArshanMansuri.pdf` to update the download in both views.
- The contact form prepares an email draft on the visitor's device. The recipient is the form's `action` in `index.html`.

## Hosting

Use the repository root as the static output on Cloudflare Pages or Vercel. There is no build step. SEO metadata and the sitemap use `arsn.ionxtech.in` from the existing `CNAME` file. If you choose another domain, update `CNAME` and the absolute site URLs in the HTML, `robots.txt`, `sitemap.xml`, `llms.txt`, and `index.md`.
