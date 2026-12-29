# Changelog

What changed in each version. Versions follow [Semantic Versioning](https://semver.org/): fixes raise the last number, new features the middle one, and big steps, or changes that need action from people running their own copy, raise the first.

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
