# VS Travel Animation

Turn your trips, treks and races into animated map videos. Fly, take the train, drive or sail between cities, walk a mountain trail or run a marathon again, then save it as an MP4.

**[Try the live demo](https://travel-map-animation.vs-ai-tech.com/)**

[![Twelve frames from eleven kinds of video: a trip on a yellow globe, a train crossing the Alps, a hiker climbing a green mountain, a year of coloured routes, two travellers 7,035 km apart, shoes waiting on a porch below a red globe, a photo of a harbour beside a red door, North America filled with flags, an old map with a steam train, a runner on a 3D map of London, a map of Malaysia with a race bib, and a doormat that says Everyone’s home](docs/preview.jpg)](https://travel-map-animation.vs-ai-tech.com/)

## Eleven kinds of video

| Page | What it shows |
| --- | --- |
| **One trip** | Up to 31 stops on a 3D globe, with your photos at each one |
| **Door to door** | A whole trip in one video: fly out, take the train or bus to the mountains, walk the trek and come home |
| **Trek** | Twelve famous treks on 3D models of the real mountains, such as Everest Base Camp, the Tour du Mont Blanc, the Camino, Kinabalu and Fuji |
| **Year in travel** | Every trip of a year in date order, with a colour for each month and your totals at the end |
| **Two paths meet** | Two people setting off from different cities and arriving together, as the distance between them counts down to zero |
| **Homecoming** | A family coming home from different cities, as their shoes gather outside the front door. For Chinese New Year, Hari Raya, Deepavali, Christmas or any day |
| **Life map** | The places someone has lived, with the years counting up and photos at each home |
| **Fill the world** | Every country you have been to filling with its own flag, beside a count out of 195 |
| **Explorer map** | One trip on a hand-drawn expedition map, with a red line that grows as you travel |
| **World marathons** | 177 marathons of 2026 on a globe, or the ones you ran, with your times, bib numbers and pace |
| **Malaysian races** | The road races and trail runs held in Malaysia in 2026, or the ones you ran |

- **Enter your trips once:** My trips keeps your trips, homes and people, and nine of the eleven kinds of video can use them.
- **Easy to fill in:** search by city or airport code, or type a whole trip, such as "21 Mar 2026 fly to Tokyo then train to Osaka".
- **Your own race routes:** add the GPX file from your watch, and the video runs your route. A few big cities have 3D streets and buildings.
- **Ready to post:** wide, tall or square, up to 4K, with travel sounds and three built-in tunes or your own music.
- **Private:** everything runs in the browser. Photos, music, recorded routes and videos are never uploaded.
- **End card:** videos close with a short "Made with" card, which you can turn off.

## Deploy your own copy

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up). The app is only static files, which Cloudflare serves for free. There is no server, database, API key or other setting you need.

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

### Count visits (optional)

You can keep a private count of how many visits your site gets and how many videos people finish. It is off by default. To turn it on, make a file named `.env` next to `package.json` with this line, then deploy:

```
COUNT_VISITS=true
```

Cloudflare then makes a small database in your own account, and the site says on every page that it counts. To see the numbers:

```bash
npm run stats
```

It stores one total for each day, page and event, such as "29 December, Life map, video made: 12". It uses no cookies and never stores who someone is, where they are or anything from their trip. It skips people whose browser asks not to be tracked. If you deployed with the button, add `COUNT_VISITS` as a build variable in the Cloudflare dashboard instead.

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
| `npm run stats` | Shows your visit count, if you turned it on |
| `npm run licenses` | Updates `public/licenses.txt` after you add or remove a library |

| File | What it does |
| --- | --- |
| `index.html`, `src/front/` | The front page |
| `my-trips/`, `src/mytrips/`, `src/flatmap.js` | My trips: the page, and its flat map |
| `src/library.js`, `src/mine.js` | What My trips keeps and how it fills in each kind of video, and the line about it on every video page |
| `src/kinds.js`, `public/clips/` | The eleven kinds as the front page shows them, and their clips |
| `trip/`, `src/main.js`, `src/film.js` | One trip: the page, and its film |
| `door/`, `trek/`, `year/`, `meet/`, `homecoming/`, `life/`, `world/`, `explorer/` | One page each, with its code in the folder of the same name in `src/`: `app.js` is the fields, `film.js` is the film |
| `marathons/`, `malaysia/` | The two race pages, which share `src/race/` |
| `src/trek/ground.js` | The 3D ground used by the trek, trip and race pages |
| `public/data/` | Trails, heights, city maps and race lists. `sources.txt` says where they come from |
| `src/shell.js`, `src/page.js`, `src/fields.js` | What those pages share: loading, preview, sound settings, export, saving, and fields such as the city search |
| `src/globe.js`, `src/draw.js` | The 3D globe, camera, pins and lines, and the lettering on the video |
| `src/vehicles.js`, `src/modes.js` | The airplane, train, car and ship |
| `src/paths.js` | Finds routes over land and sea |
| `src/timeline.js` | Decides when each part of One trip happens |
| `src/places.js` | City search, and reading a trip from a sentence |
| `src/photos.js`, `src/store.js` | Photos on the map, and keeping them in the browser |
| `src/sound.js`, `src/steps.js`, `src/music.js`, `src/mix.js` | Travel sounds, footsteps, built-in tunes, and mixing them |
| `src/exporter.js`, `src/endcard.js` | Frame-by-frame MP4 export, and the card at the end |
| `src/count.js`, `worker/count.js`, `tools/stats.mjs` | The optional visit count: what the pages send, what is stored, and the report |

To add a kind of video, copy one of the pages, then list it in `vite.config.js`, `src/kinds.js`, `worker/count.js` and `tools/stats.mjs`. [`tools/clip.js`](tools/clip.js) records the clip for the front page. The tests check that nothing is missing.

GitHub runs the tests on every push and pull request.

### Make a release

1. In [CHANGELOG.md](CHANGELOG.md), add a heading for the new version, such as `## 1.1.0 (2027-01-15)`, and list what changed. Commit it.
2. Raise the version to match, using `patch` for a fix, `minor` for a feature or `major` for a big step, or a change that needs action from people running their own copy. Then push:

   ```bash
   npm version minor
   git push --follow-tags
   ```

GitHub then tests that version and publishes the release, with your notes and a zip of the built site. It stops if the tests fail or the changelog has no notes for the version.

## Good to know

- Train, car and ship lines are likely routes over land and sea, not real railways, roads or shipping lanes. Their distances are estimates.
- The treks and races are for making videos, not for finding your way. Trails, days and stops follow a common plan for each trek, and a marathon's course may differ from the one of 2026.
- The race lists are of 2026 and are not complete. You can add a race that is missing on the page itself. For another year, add a list in `public/data/race/` and change `YEAR` in `src/race/app.js`.
- Videos of treks and mapped courses end with a small credit to OpenStreetMap, whose data they show. Please leave it in when you share them.
- Fill the world counts the 193 member states of the United Nations and its two observer states. Other places can be filled in too, and are shown as also visited. [CREDITS.md](CREDITS.md) says how borders are drawn.
- Each video takes a copy of My trips. Changing the video does not change My trips, and My trips never replaces a video you have changed without a way back.
- Everything you enter is kept in your browser, so clearing the site's data clears it too.
- The built-in music and travel sounds are generated by the code. If you add your own music, make sure you have the right to share it.

## Licence

[MIT](LICENSE). The maps, trails, flags, fonts and libraries have their own licences, listed in [CREDITS.md](CREDITS.md).
