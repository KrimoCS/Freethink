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
