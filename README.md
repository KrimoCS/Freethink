# Freethink

Freethink turns a class syllabus into a planner. Paste a schedule or import a PDF, Word document, PowerPoint file, image or text file. Review the dates, mark exams and assignments, and export a calendar file. Study guides pull concepts and practice questions from each class. Assignment prompts and class notes feed editable rough drafts that open a week before the due date.

## Run this preview

Use Node.js 24 and npm. In the repository folder, run `npm ci` followed by `npm run dev`. Open the local address printed by Vite. Use `npm run build` and `npm run preview` to try the production build.

This branch is a standalone version of the interface. Class data stays in local storage in the browser that saved it. Clearing that storage removes the data. Optional email or phone profiles encrypt the planner on this device. These identifiers do not verify ownership. There is no email or SMS delivery or password recovery. Reloading closes the profile. No API key or hosting credentials are included. Document readers and fonts are bundled during setup. Optional voice input uses your browser’s dictation service.

## What to check

The scanner uses US month-first dates and rule-based extraction, including English OCR. Compare the review screen with your original syllabus, especially tables, holidays, recurring dates and missing years. Guides and draft starters use text from the selected class. Add your own evidence and check the wording before using a draft. Calendar exports are one-time snapshots.

## Planner details

- **Classes** manages courses, colors and planning-outline preferences.
- **Deadlines** includes a full timeline, assignment and exam filters, weekly readings, course dates and completed work. Dates marked “week only” or “TBA” stay distinct from exact deadlines.
- **Drafts** prepares editable starters as material is saved and makes them available seven calendar days before each assignment. Edited drafts are preserved.
- **Study** opens study guides, flashcards, source editing and a print view.
- **Apple Calendar** exports a one-time .ics file. You can select a course, add reminders and include weekly reading blocks.
- The animated pink, purple, blue, white and black background can be paused. Motion also follows the device preference.
- See [server](server/README.md) for the optional authenticated storage components.

## Privacy and testing

The preview is intended for ages 13 and up. Teen sessions require a guardian declaration and keep dictation and optional preference storage off. This is a self-declaration in the browser. Profile passwords must be at least eight characters. The site does not send marketing emails or collect payments.

Find the policy pages and Cookie settings in the footer. Open Data & help for deletion, request templates and license notices. Full syllabus retention requires a separate opt-in. Use Classes → Planner settings for data export. See [the privacy and accessibility review](SAFETY.md) for the implementation checklist, third-party inventory, review limitations and items still open before a public launch.

Run `npm test` on Node.js 24. Tests use generated credentials, fictional identifiers and sample classes. Run `npm run test:preview` for production build checks covering escaped labels, client configuration, public routes and security headers. See the [security boundaries and release checks](SAFETY.md#security-boundaries) before hosting.

## Interface and sharing

The deadline list labels work due today, tomorrow and on past days in the planner time zone. Date ranges, weekly items and unconfirmed dates retain their original labels. The progress bar counts completed dates across the selected classes. The Study deck tracks the current card. Motion respects the system preference, with a pause control on Home. Pointer movement only affects the background on devices with a fine pointer.

The share card contains only Freethink branding. Set `VITE_SITE_ORIGIN` to your public HTTPS origin at build time for absolute social preview URLs. Local builds use a relative asset. The card and the page must be accessible to any service that generates a link preview.
