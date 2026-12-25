# 1. SipStream runs on one device, with no backend

- Status: accepted
- Date: 2026-12-23
- Issue: [#35](https://github.com/XYIAN/sip-stream/issues/35)

## Context

SipStream was built around a Supabase project: accounts, friends, notifications and games shared live
between phones. That project no longer exists, so every page showed "Connection failed" and nothing could
be played. Hosting plans limit how many free projects one account can keep, and this app will not get one.

People playing a card game are in the same room. They do not need five phones in sync; they need one phone
on the table that knows the rules.

## Decision

**Offline mode is the whole app.** One device is passed around or left on the table.

| Topic | Decision |
|---|---|
| Players | Names typed in at setup and remembered on this device. No accounts |
| Games | One game at a time, plus the last 20 finished. A game survives closing the tab |
| Removed | Sign-in, friends, notifications, joining by game id, presence |
| Rules | Pure functions in `src/domain`. They know nothing about React, storage or the browser |
| Storage | One versioned JSON document in `localStorage`, behind the `AppStorage` interface |
| Network | None needed after the first visit. The app calls no server of any kind |

### Why `localStorage` and not IndexedDB

The document is small (tens of kilobytes) and is always read and written whole. IndexedDB adds an
API to wrap and nothing in return. `AppStorage` is asynchronous, so IndexedDB or a server can take its
place without changing a screen.

### What storage promises

- Data is checked when read. If it cannot be understood it is set aside under a second key and the app
  starts fresh, rather than crashing or silently losing it.
- The document carries a version. Whoever changes its shape raises the version and converts older data
  when it is read. A copy of the app that meets data from a newer version, such as an old tab, leaves it
  alone and does not save.
- If the browser refuses to save, the game goes on and the player is told once.
- Names stay on the device. Clearing the browser's data for the site removes everything.

## Options not taken

| Option | Why not |
|---|---|
| A new Supabase project | Declined by the owner |
| Phone-to-phone play (WebRTC) | Still needs a server to introduce the phones, and does not work offline |
| A static page saying the app is retired | Honest, but the app can be useful without a backend |

## Consequences

- Nobody can follow the game from their own phone. That is a real loss, and the price of needing nothing.
- There is no server, no key and no personal data to protect.
- `@supabase/supabase-js`, the SQL files and the environment variables are deleted.
- Pull request [#22](https://github.com/XYIAN/sip-stream/pull/22) (row-level security and trigger fixes) is
  closed, not merged: it fixes a database that is gone. If a backend ever returns, start from its branch
  `fix/15-rls-policies` and not from the old `database-setup.sql`, whose policies were too open.
- A backend would come back as a second `AppStorage` and a new decision record.
