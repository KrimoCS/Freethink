# Server persistence

The preview uses browser storage. These additional modules preserve the authenticated storage implementation without private accounts, course data, platform-specific identity code, or credentials.

For an authenticated deployment, apply `initial.sql` and `profiles.sql` in order to an empty D1 database. Mount `route.ts` at `/api/workspace` and `profiles.ts` at `/api/profiles`. Include `policy.ts`, adjust imports for those paths, use Zod 4 and bind D1 as `DB`. Use `server/storage.ts` as `lib/freethink/storage.ts` for that build and adapt the policy disclosures for the actual service. Each password-protected profile is separate from the original planner.

Both adapters deny access until `owner()` in `policy.ts` returns a stable ID from a verified server session. Never trust a browser-supplied user ID or role. Keep the API on the planner’s origin and preserve the request URL’s public origin at the host. Changes and profile reads require a matching `Origin` or `Sec-Fetch-Site: same-origin`. Conflicting headers, URL parameters and unexpected JSON fields are rejected.

`npm test` checks the shared policy with synthetic requests from the storage client. Before enabling hosted storage, separately verify authentication, account isolation, version conflicts and deletion against an isolated D1 database with synthetic accounts.
