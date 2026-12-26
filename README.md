# One in Lumenion

**Play the daily game:** [lumenion.cc.cd](https://lumenion.cc.cd)

A browser game about finding the less obvious answer. Name a planet, a lunar phase or a chess piece before the timer runs out. Each accepted answer lifts Lume toward Galaxy.

This repository contains a **standalone demo** with two replayable rounds. It runs entirely in the browser. No account, API key or database is needed.

## Run locally

Use Node.js 22.12+ or 24 LTS and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite and choose **Play demo**. The first round starts with a planet prompt. Try `Mars` or `Neptune` to see how the answer changes the climb.

## Play

- Answer seven prompts in a round. You get 25 seconds per prompt and can retry an unrecognized answer. When time runs out, the game checks your current draft. A miss earns 0 TT.
- Each question has one answer worth 100 TT. Spelling variants share the same score. Seven top answers reach Galaxy at 700 TT.
- Drag Lume or use the arrow keys when the input is empty. **Motion settings** offers Full, Gentle and Off. You can mute sound independently.
- On the results screen, select a row to see the prompt and accepted answers by tier. Replay a round or try the other one. Reloading the page resets your run.

## Comparisons and privacy

The chart uses fixed sample opponents, not people playing online. Your percentage counts only sample scores strictly below yours. The live game uses a mix of player results and simulated opponents to provide a comparison when few people have finished. The live service and daily question bank are not part of this demo.

Answers and scores stay in memory. The mute setting is saved locally if browser storage is available. **Copy results** copies your score summary without your answers.

## Change the game

- [Sample rounds](src/samples.ts) contains the prompts, aliases, points and comparison data. Scores are editorial choices, not estimates of real answer frequency.
- [Answer matching](src/matching.ts) handles case, punctuation and unambiguous one-letter typos.
- [Round state](src/game.ts) defines the tiers, ascent and transitions. [Flight](src/useFlight.ts) animates the climb.

All demo answers are readable in the source. Do not put secret answers or credentials in a client build.

## Test and build

```sh
npm run lint
npm run coverage
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start a local preview of the build. To inspect it manually, run `npm run preview`. A static web server can serve the contents of `dist/` from a root or subdirectory.

## Credits

- Gameplay inspired by OpenKrillion. Web Audio effects adapted from [OpenKrillion](https://github.com/VulcanEon/openkrillion.com-service) under its [MIT license](public/notices/OpenKrillion.txt).
- ClickSpark and Counter from [React Bits](https://github.com/DavidHDev/react-bits) are integrated into this game under the [React Bits terms](public/notices/React-Bits.txt). They are not offered as a standalone component collection.
- [Jersey 10](public/fonts/fontsource-jersey-10-5.3.1-LICENSE.txt) and [Pixelify Sans](public/fonts/fontsource-pixelify-sans-5.3.1-LICENSE.txt) are distributed with their SIL Open Font License notices.
- [React](public/notices/react.txt), [React DOM](public/notices/react-dom.txt) and [Scheduler](public/notices/scheduler.txt) retain their MIT notices.

Third-party terms apply to their respective materials. This repository does not grant a blanket license to redistribute the game or its artwork.
