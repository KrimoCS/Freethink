# Server persistence

The preview uses browser storage by default. This directory also preserves the server-side validation, conflict handling and database schema from the hosted app. It deliberately omits the private site's accounts, initial course content, platform starter, and credentials.

To integrate with an authenticated server, use the migration in this folder on an empty D1 database, mount the route at `/api/workspace` with Zod 3 and a D1 binding named `DB`, and provide your server-side identity function. The identity stub denies access until connected to a verified session. Never accept a user ID directly from the browser. Replace `lib/freethink/storage.ts` with the contents of `server/storage.ts` in that build. Run the Vite preview unchanged to use local storage instead.
