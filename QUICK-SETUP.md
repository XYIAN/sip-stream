# Quick Setup Guide for SipStream

## Your Supabase Connection Details

Do not write real values in this file. Copy `.env.example` to `.env.local` (git-ignored) and fill in the two values from your Supabase dashboard under **Project Settings** → **API**:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Use the **anon** (public) key only. It is safe in the browser because every table has row-level security (see `database-setup.sql`). Never put the `service_role` key or the database password / connection string in this repository or in a `NEXT_PUBLIC_` variable.

## Step 1: Set Up Database

1. Go to your Supabase dashboard: https://supabase.com/dashboard (open your project)
2. Navigate to **SQL Editor**
3. **New project:** copy and paste the contents of `database-setup.sql` and click **Run**. It creates the tables, row-level security policies, functions and triggers, and is safe to run again.
4. **Existing project** created from the 2025 `database-setup.sql`: run every file in `supabase/migrations/` in order instead (today: `20261215000000_tighten_rls.sql`). Until it runs, any signed-in user can edit any game, and joining a game fails because `join_game` does not exist.
5. Turn on **Confirm email** (Authentication → Providers → Email). Game membership is checked by sign-in email, so an unconfirmed account must not be able to claim someone else's address.

## Step 2: Enable Authentication

1. In Supabase dashboard, go to **Authentication** → **Settings**
2. Make sure **Email auth** is enabled
3. Optionally configure email templates if desired

## Step 3: Enable Realtime

1. In Supabase dashboard, go to **Database** → **Replication**
2. Make sure **Realtime** is enabled for both tables:
   - `games`
   - `game_history`

## Step 4: Deploy Your App

### Option A: Vercel (Recommended)

1. Go to [vercel.com](https://vercel.com)
2. Import your GitHub repository
3. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`: your project URL (`https://your-project-ref.supabase.co`)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: your anon key
4. Deploy!

### Option B: Netlify

1. Go to [netlify.com](https://netlify.com)
2. Import your GitHub repository
3. Set build command: `npm run build`
4. Set publish directory: `.next`
5. Add the same environment variables as above
6. Deploy!

## Step 5: Test Your App

1. Visit your deployed app
2. Create an account or sign in
3. Create a new game
4. Test real-time functionality with multiple browser tabs

## Troubleshooting

### Database Connection Issues

- Verify `NEXT_PUBLIC_SUPABASE_URL` is correct
- Check that the Supabase project is active (free projects pause when idle)

### Authentication Issues

- Ensure email auth is enabled in Supabase
- Check that the API key is correct

### Real-time Not Working

- Verify realtime is enabled for both tables
- Check browser console for connection errors

### Build Errors

- Make sure all environment variables are set correctly
- Check that the database schema was created successfully

## Support

If you encounter any issues:

1. Check the browser console for errors
2. Verify all environment variables are set
3. Ensure the database schema is created correctly
4. Check Supabase logs in the dashboard
