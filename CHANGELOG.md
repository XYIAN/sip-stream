# Changelog

All notable changes to SipStream will be documented in this file.

## [Unreleased]

### The offline rework

- **The app needs no backend.** Sign-in, friends, notifications and live games between phones are gone, with Supabase and its setup files. See `docs/adr/0001-offline-only.md`.
- Kings Cup, Never Have I Ever and Custom Deck are now three different games with real decks and tested rules. Sips are counted per player.
- Adults-only notice, alcohol-free mode, playing without sips, water and stop prompts, a cap on what anyone owes, and a page on playing safely.
- New look in light and dark, with motion that can be switched off.
- Installable, and works with no network after the first visit. New versions wait to be accepted.
- Browser tests in CI: whole games, accessibility, offline.
- PrimeReact 10 is used unstyled; PrimeIcons is 7.0.0; PrimeFlex, React Hook Form and its resolvers are removed.

### Earlier

- Pin Node 26 (`.nvmrc`, Netlify `NODE_VERSION`), require Node >=24 in `engines`, and remove the single-page-app catch-all redirect that conflicted with the Next.js runtime on Netlify.
- Remove the Supabase project URL, anon key and database connection string from `QUICK-SETUP.md`; add `.env.example`.
- Upgrade to Next.js 16.5 and React 19.3; `npm run lint` now runs `eslint .`; add a `browserslist` (Safari 15+) so the glass blur keeps its `-webkit-backdrop-filter` prefix.
- ESLint 10 with the native flat config of `eslint-config-next` 16 (no FlatCompat); TypeScript 6.0.
- zod 4 and `@hookform/resolvers` 7 (clears the zod 3 memory-exhaustion advisory).
- Move turn, drink-counter and card-draw rules into `src/lib/game-logic.ts` (no behaviour change) with Vitest unit tests; add GitHub Actions CI and Dependabot.
- Rework the Supabase, auth, notifications, friends and game-tips effects so none sets state synchronously; `react-hooks/set-state-in-effect` is back to its default `error` and there are no hook warnings left. Remove the unused `useFriends` hook.

## [0.1.0] - 2024-12-19

### ✅ **FIXED - Database & Connection Issues**

- **Fixed circular database references** - Reordered table creation to prevent foreign key conflicts
- **Fixed friends query errors** - Removed incorrect foreign key syntax causing 400 errors
- **Fixed create game functionality** - Database schema now matches application code
- **Fixed Supabase connection issues** - Environment variables properly configured
- **Fixed real-time subscriptions** - All tables properly added to realtime publication

### ✅ **ENHANCED - Authentication System**

- **Improved auth flow** - Better error handling and user feedback
- **Fixed session management** - Proper token refresh and session persistence
- **Enhanced login experience** - Clear success/error messages with toasts
- **Fixed auth provider integration** - Proper context setup and state management

### ✅ **IMPROVED - Social Features**

- **Fixed friends list queries** - Corrected foreign key references
- **Enhanced user search** - Better search functionality for adding friends
- **Improved notifications** - Real-time notification system working properly
- **Fixed friend request flow** - Complete friend request and acceptance workflow

### ✅ **POLISHED - UI/UX**

- **Fixed background image** - Parallax background now displays correctly
- **Enhanced button styling** - Glossy UI theme with smooth animations
- **Improved mobile responsiveness** - Better touch interactions and layout
- **Fixed loading states** - Proper loading indicators throughout the app
- **Enhanced error handling** - Better error messages and recovery

### ✅ **OPTIMIZED - Performance**

- **Fixed build errors** - All TypeScript and linting issues resolved
- **Optimized bundle size** - Reduced JavaScript bundle sizes
- **Improved loading times** - Faster page loads and transitions
- **Enhanced real-time performance** - More efficient Supabase subscriptions

### ✅ **COMPLETED - Core Features**

- **Game creation** - Full game creation workflow working
- **Game joining** - Join existing games with game ID
- **Real-time game state** - Live updates across all players
- **Drink counter** - Real-time drink tracking
- **Player management** - Turn-based gameplay with player progression
- **Game history** - Complete action logging and history viewing
- **Card drawing system** - Random card generation with rules
- **Multiple game types** - Kings Cup, Never Have I Ever, Custom Deck

### ✅ **ADDED - New Features**

- **Friends system** - Add, manage, and view friends
- **Real-time notifications** - Live updates for social interactions
- **User profiles** - Customizable usernames and display names
- **Online status tracking** - See when friends are online/in-game
- **Game invitations** - Invite friends to games (infrastructure ready)
- **Mobile-first design** - Optimized for mobile devices
- **Glossy UI theme** - Modern, attractive interface
- **Parallax background** - Custom branding with background image

### 🔧 **Technical Improvements**

- **Updated database schema** - Proper table relationships and constraints
- **Enhanced TypeScript types** - Better type safety throughout
- **Improved error handling** - Comprehensive error catching and reporting
- **Better code organization** - Proper Next.js App Router structure
- **Enhanced security** - Proper Row Level Security policies
- **Optimized queries** - Better database performance

### 📱 **Mobile Experience**

- **Touch-friendly interface** - Optimized for mobile interactions
- **Responsive design** - Works perfectly on all screen sizes
- **Fast loading** - Optimized for mobile networks
- **Intuitive navigation** - Easy-to-use mobile interface

### 🚀 **Deployment Ready**

- **Vercel compatible** - Ready for Vercel deployment
- **Netlify compatible** - Ready for Netlify deployment
- **Environment configuration** - Proper environment variable setup
- **Build optimization** - Production-ready builds

---

## Previous Versions

### [0.0.1] - Initial Setup

- Initial Next.js project setup
- Basic authentication with Supabase
- Core game functionality
- Real-time features
- Mobile-first design
- Social features foundation
