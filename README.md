# SipStream

[![CI](https://github.com/XYIAN/sip-stream/actions/workflows/ci.yml/badge.svg)](https://github.com/XYIAN/sip-stream/actions/workflows/ci.yml)

Party card games for one phone in the middle of the table. SipStream deals the cards, knows the rules,
remembers whose turn it is and keeps count of who owes a sip, with or without alcohol.

**[Play it](https://sip-stream.netlify.app).** No account, and after the first visit no signal either.

| Home | A card | Light theme |
|---|---|---|
| ![The home screen, with the cup artwork above the menu](docs/images/home-dark.png) | ![A nine of hearts asking for rhymes, above a cup for each player](docs/images/card-dark.png) | ![The table in the light theme](docs/images/table-light.png) |

## Games

| Game | How it goes |
|---|---|
| **Kings Cup** | A real 52-card deck with a rule for every rank: mates, question master, house rules. Over at the fourth king |
| **Never Have I Ever** | 48 statements to read out. Everyone who has done it takes a sip |
| **Custom Deck** | Your own cards. Say what each one does and who it is for |

Everyone has a cup on screen that fills as they owe sips. Tap it to take, pass or give one. People can join
late, leave early, and play without sips. Every move is saved, and every move can be undone.

## Playing safely

SipStream is for adults, and it is built to keep the evening pleasant:

- Alcohol-free play is an equal choice from the first screen.
- Passing is always free, and anyone can stop taking sips and stay in the game.
- Nobody can owe more than 5 sips. Water is suggested after every 5 and stopping after every 10.
- There is no winner, no endless waterfall and no king's cup to drink.
- A page on [playing safely](https://sip-stream.netlify.app/safety) says when to call for help.

## Your data

Names, cards and games stay in your browser's storage on your device. The app calls no server. Clearing the
site's data removes everything. [The decision record](docs/adr/0001-offline-only.md) explains why there is
no backend.

## Development

Needs Node.js 24 or later (26 is pinned in `.nvmrc`). There is nothing to configure.

```bash
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run build` | Production build, then the service worker with its list of files |
| `npm start` | Serves that build. The service worker only runs here, not in `dev` |
| `npm test` | Unit tests for the rules, the storage and the settings |
| `npm run test:e2e` | Browser tests against the build: whole games, accessibility, offline |
| `npm run lint`, `npm run typecheck` | ESLint and TypeScript |

The first run of the browser tests needs `npx playwright install chromium webkit`.

### How it is put together

```
src/
├── domain/       The rules. Pure functions, no React and no browser
├── storage/      The saved document, how it is checked, and where it is kept
├── state/        React's view of that document, the theme, and updates
├── components/   What you see
└── app/          One folder per screen
scripts/          Builds the service worker
e2e/              Browser tests
design/           The original artwork
```

A move goes one way: a component calls `act(action)`, the pure function `play(game, action, at)` returns the
next game, and that is drawn and saved. To change a rule, start in `src/domain` with its test.

Built with Next.js, React, TypeScript, PrimeReact 10 (for behaviour, without its themes) and Tailwind CSS.

### Deployment

Netlify builds `main` with the settings in `netlify.toml`. No environment variables are needed.

## License

[MIT](./LICENSE)
