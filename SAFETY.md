# Freethink privacy and accessibility review

Reviewed December 19, 2026. This describes the preview and the decisions still needed before a public international release. It is a technical review. It does not certify legal compliance.

## What the app does

| Area | Implementation and checks |
| --- | --- |
| Privacy | The privacy notice describes the saved content, browser processing, access, separate profiles, retention, browser speech providers, hosting and data controls. |
| Terms | The terms explain eligibility, permission to use course material, academic integrity, limitations of extraction and drafts, and third-party calendars. |
| Refunds | The current service is free. The policy covers unrecognized charges and independent providers. |
| Cookies | The policy distinguishes host sign-in, session access, consent storage, device-local records and ordinary cached files. |
| Permission banner | No optional mode saved by default. Adults see equally prominent choices. Cookie settings removes the remembered mode. An answer expires in 180 days. |
| Form choices | Terms acceptance and privacy acknowledgement are distinct unchecked inputs. A version and date are recorded in the encrypted profile. Copying classes, retaining the full syllabus and including instructions in calendar files are separate choices. Saving source materials requires permission. |
| Data minimization | Files are read in the browser. Saving an import normally retains selected entries and their instructions. Review these fields for personal details. No original upload, date of birth or marketing list is needed. |
| Third-party software | Dependency and data-flow review below. |
| Choice design | No forced opt-in to optional features. Confirmations protect destructive actions. No countdowns, artificial scarcity or preselected marketing options. |
| Fees | No payment processor, paid trial, checkout or renewal. |
| Testimonials | No review widgets, invented testimonials or social-proof counters. |
| Product claims | Rule-based drafts and guides are starting points. Unconfirmed dates are labeled. Calendar files are snapshots. |
| Image alternatives | The brand has a text name. Repeated illustrations use empty alt text. Decorative backgrounds are hidden from assistive technology. Icon controls have accessible names. |
| Contrast | Darker muted text, more distinct control borders, visible focus rings and background overlays. Review all animated states and contrast on representative screens before launch. |
| Keyboard | Skip link, native controls and dialogs, Escape dismissal, focus restoration and reduced-motion support. Verify more screen readers and mobile keyboards before a public release. |
| Business information | Deferred. Supply the operator’s legal identity, required addresses and a monitored support route before release. No address was fabricated. |
| Children and teens | A neutral age range precedes planner access. Under 13 is blocked. Teen sessions require a guardian declaration and disable dictation and optional mode storage. This browser check does not verify age or parental authority. |
| Email | No outbound email, SMS or campaigns. No mailing list to unsubscribe from. Introduce appropriate opt-in, unsubscribe and suppression handling before enabling marketing. |
| Asset rights | Locally bundled DM Sans and Caveat include SIL Open Font License notices. Lucide, React, JSZip, PDF.js and Tesseract notices are bundled. The logo is based on the project sketch. See Data & help → Credits & licenses. |
| Erasure | Download or clear one planner, remove one profile, or delete all Freethink data for the signed-in account. Standalone erasure applies to the current browser. A private request template is available. Downloading a template does not submit it. |

## Libraries and data flow

- The standalone app uses React, React DOM, Lucide, Vite, local fonts, JSZip for Word and slide XML, PDF.js for PDF text, and Tesseract for English OCR. Browser readers, workers, models, fonts and supporting assets use this app’s origin. The OCR language cache is disabled. No analytics, ad, payment, social login or remote AI SDK is configured by the app.
- Optional dictation is a browser API that may send audio to a speech provider. It requires an in-app confirmation before the browser prompt. The app handles the transcript and does not store audio. The teen interface omits the microphone.
- Hosted storage uses a verified host identity and a database. The original planner is readable by the operator. Profile keys are derived in the browser. The storage service receives the lookup hash, salt, nonce, version and encrypted contents. A lookup hash is pseudonymous and can be linked to a person. Profile aliases do not verify email or phone ownership. The host account remains the security boundary.
- The public branch uses local storage by default. Clearing site data destroys the local copy. The server adapters deny access until wired to an authenticated session. An alias and password are not a replacement for a public identity service.
- The package audits reported zero known vulnerabilities on the reviewed lockfiles after updates, including PDF.js 6.5.438 and Vite 8.4.4. The audit covers registry advisories for those dependency trees. It does not test hosting infrastructure, the browser’s speech provider or unknown vulnerabilities.

## Security boundaries

- The original planner is available to anyone with access to the same browser profile. Optional encrypted profiles use email or phone aliases. There is no administrator role, admin page or role selection at sign-up. Copying classes into a new profile leaves the original planner in place.
- Links can open Home or Deadlines. They cannot choose a planner, owner or role. Unknown paths return 404 in Vite. If a host rewrites every path to the app, the client shows a missing-page message before opening any planner. Configure the host to return 404 for unknown paths.
- The optional [storage adapters](server/README.md) require a verified server session and scope queries to that owner. They are disabled in this build. Follow [OWASP's authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and repeat isolation checks with real session enforcement before enabling hosted storage.
- Study and draft generation use local rules. Instructions inside documents are course text. There is no model API or tool execution to test. Reassess untrusted document handling, model permissions and output validation before connecting an AI provider.
- Client environment injection is disabled. Only the public HTTPS origin for the share card is used at build time. Keep secrets out of client code, public files and browser storage. See [Vite's environment guidance](https://vite.dev/guide/env-and-mode.html). The asset check rejects common private file names and links. It cannot detect every hardcoded secret.
- The production build includes a content security policy for local scripts, workers, fonts and document readers. Apply the generated `dist/_headers` on the host or configure equivalent HTTP response headers. Verify the deployed responses over HTTPS. The [HTML fallback has limited coverage](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP), including no protection against other sites embedding the page.

## Release checks

Run `npm ci`, `npm audit`, `npm test`, `npx tsc --noEmit`, `npm run build` and `npm run test:preview`. The preview check rebuilds the site with a synthetic key, verifies rendered text and checks routes and headers over loopback. Check all three age branches, mobile and keyboard access, dialog focus, optional storage refusal, revocation, deletion and PDF files. Use synthetic records. Repeat after dependency changes.

Before opening access in each market, have qualified counsel review age assurance, the basis for each use of data, parental authorization, consumer terms, local disclosures, cross-border processing, provider contracts and retention schedules. Establish an operator contact, a process to verify and respond to requests, incident handling and a route for guardian concerns. Review educational privacy obligations before school deployments. Keep student data and credentials out of source control.

## Primary guidance for the release review

- [FTC guidance for general-audience and teen services](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)
- [European Commission guidance on children’s personal data](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data/are-there-any-specific-safeguards-data-about-children_en)
- [ICO guidance on privacy defaults for children](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/7-default-settings/)
- [W3C Web Content Accessibility Guidelines](https://www.w3.org/TR/WCAG22/)
- [FTC guidance on commercial email](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business)

