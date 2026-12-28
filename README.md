# Travel map video

Type your cities and get a 3D travel map video. Fly, take the train, drive or sail between stops, add your photos and music, then save it as an MP4.

**[Try the live demo](https://travel-map-animation.vs-ai-tech.com/)**

[![Four frames from a video: an airplane, a train, a car and a ship travelling across a 3D globe](docs/preview.jpg)](https://travel-map-animation.vs-ai-tech.com/)

- **Easy routes:** search by city or airport code, or type a whole trip, such as "Kuala Lumpur take flight to Tokyo then train to Osaka". Up to 31 stops.
- **Your own touches:** up to 6 photos at each stop, three built-in tunes or your own music, four looks, country flags and a running distance.
- **Ready to post:** wide, tall or square, up to 4K, with sound.
- **Private:** everything runs in the browser. Photos, music and videos are never uploaded.

## Deploy your own copy

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up). The app is only static files, which Cloudflare serves for free. There is no server, database, API key or other setting to fill in.

### Option 1: one click

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/visernchua/travel-map-animation)

Cloudflare asks you to sign in to GitHub or GitLab, makes your own copy of the code there, and puts it online. After that, every change you push to your copy updates your site.

### Option 2: from your computer

You need [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/) 22.19 or newer. Run these one at a time in a terminal.

1. Get the code:

   ```bash
   git clone https://github.com/visernchua/travel-map-animation.git
   cd travel-map-animation
   npm install
   ```

2. Sign in to Cloudflare. This opens your browser, where you approve the request:

   ```bash
   npx cf auth login
   ```

3. Put it online:

   ```bash
   npm run deploy
   ```

The last lines show your address, like `https://travel-map-animation.<your-name>.workers.dev`. A new site can take up to a minute to load fully.

To update your site later, change the code and run `npm run deploy` again.

### Change the address

- **Another name:** edit `name` in [`cloudflare.config.ts`](cloudflare.config.ts), then deploy. If you have already deployed, this makes a second site, so delete the old one in the Cloudflare dashboard.
- **Your own domain:** in the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Workers & Pages**, choose your site, then **Settings > Domains & Routes > Add**. The domain must already be in your Cloudflare account.

### Host it somewhere else

Download the zip from the [latest release](https://github.com/visernchua/travel-map-animation/releases/latest), unzip it, and upload everything inside to any static web host. You don't need Node.js for this. To build it yourself instead, run `npm run build` and use the files in `.cloudflare/output/v1/workers/default/assets`. It must be served over HTTPS and from the root of a domain, not from a subfolder. The `_headers` file sets security headers on Cloudflare; other hosts may need their own version.

### If something goes wrong

| Problem | What to do |
| --- | --- |
| `Not logged in` or `No authentication token found` | Run `npx cf auth login` again and approve it in the browser. Signing in on the Cloudflare website is not enough. |
| Errors about the Node.js version | Run `node -v`. If it is older than 22.19, install the current LTS version. |
| The page is blank right after deploying | Wait a minute, then reload. New files take a moment to reach every location. |
| "This browser can preview but not encode video" | Use a current version of Chrome, Edge, Safari or Firefox. |

## Work on the code

```bash
npm run dev
```

This starts the app on your computer and prints its address. It reloads as you edit.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app locally |
| `npm test` | Runs the tests |
| `npm run check` | Builds the app and checks the deploy without uploading anything |
| `npm run deploy` | Builds the app and puts it online |
| `npm run licenses` | Updates `public/licenses.txt` after you add or remove a library |

| File | What it does |
| --- | --- |
| `src/main.js` | The page: route editor, settings, preview and saving |
| `src/film.js` | The 3D globe, camera and lettering |
| `src/vehicles.js`, `src/modes.js` | The airplane, train, car and ship |
| `src/paths.js` | Finds routes over land and sea |
| `src/timeline.js` | Decides when each part happens |
| `src/places.js` | City search, and reading a trip from a sentence |
| `src/photos.js`, `src/store.js` | Photos on the map, and keeping them in the browser |
| `src/sound.js`, `src/music.js`, `src/mix.js` | Travel sounds, built-in tunes, and mixing them |
| `src/exporter.js` | Frame-by-frame MP4 export |

GitHub runs the tests on every push and pull request.

### Make a release

1. In [CHANGELOG.md](CHANGELOG.md), add a heading for the new version, such as `## 1.1.0 (2027-01-15)`, and list what changed. Commit it.
2. Raise the version to match, using `patch` for a fix, `minor` for a feature or `major` for a change that needs action from people running their own copy. Then push:

   ```bash
   npm version minor
   git push --follow-tags
   ```

GitHub then tests that version and publishes the release, with your notes and a zip of the built site. It stops if the tests fail or the changelog has no notes for the version.

## Good to know

- Train, car and ship lines are likely routes over land and sea, not real railways, roads or shipping lanes. Their distances are estimates.
- The built-in music and travel sounds are generated by the code. If you add your own music, make sure you have the right to share it.

## Licence

[MIT](LICENSE). The map, flags, fonts and libraries have their own licences, listed in [CREDITS.md](CREDITS.md).
