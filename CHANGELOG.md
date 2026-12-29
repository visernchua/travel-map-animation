# Changelog

What changed in each version. Versions follow [Semantic Versioning](https://semver.org/): fixes raise the last number, new features the middle one, and big steps, or changes that need action from people running their own copy, raise the first.

## 4.0.1 (2026-12-29)

- If you run your own copy with `COUNT_VISITS` on: the front page and My trips now count visits and say so, like every other page. In 4.0.0 they did neither, so people who arrived at the front page are missing from that version's visits.

## 4.0.0 (2026-12-29)

One app instead of eleven separate pages.

- **A new front page** shows all eleven kinds of video as playing clips. Choose what you want to show, such as a trip, a year, people or a race, and it points out the kinds that suit.
- **My trips:** enter your trips, homes and people once, and use them in nine of the eleven kinds. Type trips as plain lines, such as "21 Mar 2026 fly to Tokyo then train to Osaka", and paste several at once. Everything appears on a flat map.
- What you had already entered in Year in travel, Life map and Homecoming is brought into My trips the first time you open it. Trips in One trip and Explorer map have no dates, so they stay on their own pages.
- Your own changes to a video are kept. If you do replace one from My trips, you can put your version back, photos included.
- One trip has moved from `/` to `/trip/`. The other addresses are the same, and everything you saved still opens.

If you run your own copy, there is nothing to change: get the new code and run `npm run deploy`. If you have linked straight to One trip, change the link to `/trip/`.

## 3.1.0 (2026-12-29)

- **Homecoming**, a new kind of video: a family sets off from different cities and arrives at one home. A chalk outline waits outside the front door for everyone still on the way, and their shoes land in it as they arrive. When they are all there, the door opens.
- Choose Chinese New Year, Hari Raya, Deepavali, Christmas or any day. Each has its own colours, things on the floor and words to start from.
- Add up to 8 groups with adults and children, their own shoes and stops on the way, arriving one by one or all together.

If you run your own copy, there is nothing to change: get the new code and run `npm run deploy`.

## 3.0.0 (2026-12-29)

Four new kinds of video, for treks, whole trips and races. What you made in earlier versions still opens.

- **Trek:** twelve famous treks, walked stop by stop on a 3D model of the real mountain: Kinabalu, Everest Base Camp, Annapurna Base Camp, Mardi Himal, Manaslu, the Annapurna Circuit, Langtang, the Tour du Mont Blanc, the Camino, Rinjani, Fuji and Yushan. A height profile fills in as you walk.
- **Door to door:** one video of a whole trip. Fly out, take the train or bus to the mountains, walk the trek and travel home, with the days counted along the way.
- **World marathons:** look back at 177 marathons of 2026 on a globe, or fly from one of your own races to the next. The courses of London, Boston, Vienna and the Jungfrau are run in 3D.
- **Malaysian races:** the same for the road races and trail runs held in Malaysia in 2026, on a relief map.
- On both race pages you can add your finish time, bib number and pace, and the GPX file from your watch to run your own route again. One switch turns the routes off for the whole video, and each race has its own.
- Videos that show OpenStreetMap data end with a small credit.
- The menu has a row of its own on screens too narrow for ten names.

If you run your own copy, there is nothing to change: get the new code and run `npm run deploy`. The new trails, heights and city maps add about 6 MB to the site. Each page loads only what it needs.

## 2.1.0 (2026-12-29)

- Videos now end with a short card, "Made with VS Travel Animation", in the colours of the film. A tick box above **Export MP4** turns it off.
- If you run your own copy, you can keep a private count of visits and finished videos. It is off unless you turn it on.
- Fixed: on One trip, clicking the timeline during playback now jumps to that moment. It used to only pause.

## 2.0.1 (2026-12-29)

- Every page now links to the project on GitHub, at the top right.

## 2.0.0 (2026-12-29)

A new name, **VS Travel Animation**, and five new kinds of video. What you made in version 1 still opens.

- **Year in travel:** every trip of a year in date order. Each month has its own colour, and the film ends on your totals.
- **Two paths meet:** two people set off from different cities and arrive together, while the distance between them counts down to zero.
- **Life map:** the places someone has lived, with the years counting up and up to 4 photos at each home.
- **Fill the world:** every country you have been to fills with its own flag, beside a count out of 195.
- **Explorer map:** one trip on a hand-drawn expedition map, with a red line that grows as you travel.
- A menu to move between the pages, and a fifth look, Plaster, for a single trip.
- Fixed: on long trips the length slider lost its coloured part.

If you run your own copy, there is nothing to change: get the new code and run `npm run deploy`. Your site keeps its address. The zip below is now called `vs-travel-animation`.

## 1.0.0 (2026-12-29)

The first release.

- Type cities, airport codes or a whole trip in one sentence, with up to 31 stops.
- Travel by plane, train, car or ship. Ships find a way around land, and trains and cars stay on it where they can.
- Add up to 6 photos at each stop, three built-in tunes or your own music, and travel sounds.
- Show or hide the title, distance, city names, country flags and clouds, and choose from four looks.
- Export an MP4 with sound: wide, tall or square, up to 4K at 60 frames a second.
- Everything runs in the browser, and nothing is uploaded.
- Deploy your own copy to Cloudflare with one click or three commands.
