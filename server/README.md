# Server persistence

The preview uses browser storage. These additional modules preserve the authenticated storage implementation without private accounts, course data, platform-specific identity code, or credentials.

For an authenticated deployment, apply initial.sql and profiles.sql in order to an empty D1 database. Mount route.ts at /api/workspace and profiles.ts at /api/profiles. Adjust imports for those paths, use Zod 4 and bind D1 as DB. Both owner functions deny access until replaced with verified server-side session identities. Never rely on a user ID supplied by the browser. Use server/storage.ts as lib/freethink/storage.ts for that build and adapt the policy disclosures for the actual service. Each password-protected profile is separate from the original planner.
