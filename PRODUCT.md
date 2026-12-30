# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Markus, who writes the notes, and classmates who study for the same school tests. The notes are in German; the school context is Austrian.

They need to learn the material of an upcoming test and find out what they do not know yet.

## Product Purpose

examnotes is a web app for browsing and reading `.mdp` exam notes. It gives the class one place to learn a topic and to test their knowledge of it.

It succeeds when a reader can prepare for a test from the summary alone, without the original notes, and can identify gaps with the exam.

## Positioning

Each topic pairs a summary with a matching exam. Both are derived from the class's own material, and the summary covers everything that the exam tests.

## Operating Context

The app must serve four situations:

- **Learning at a desk:** reading full summaries on a laptop or desktop over longer sessions.
- **Reviewing on a phone:** quick revision on the go or shortly before a test.
- **Self-testing:** working through flashcards and exam questions to find gaps.
- **Printing:** studying summaries and exams on paper.

Notes are created from raw class material with the scripts in `scripts/` and the process in `EXAM_NOTE_WORKFLOW.md`. The author approves both pages before publication. A push to `main` deploys the site to GitHub Pages, so new notes require a new build.

## Capabilities and Constraints

### Functionality

- Home lists all topics in a table, grouped by subject, with name, description, test date and links to the summary and the exam. The search covers the headings of the notes and all metadata fields except language, creation date, update date and difficulty. A row shows which hidden value matched.
- The viewer renders a note and links to the other pages of the same topic.
- A summary has a table of contents and ends with a link to its exam page.
- An exam page contains a flashcard deck, a quick overview exam and a full exam. The pass mark is always 50%, following the Austrian grading regulation (LBVO).
- Settings offer a system, light or dark theme, and the system language, English or German. On small screens, another setting, off by default, lets the navigation bar and the topic tabs scroll away with the page. The browser stores the choices.

### Constraints

- The app remains a static site without a backend, accounts or tracking.
- Notes remain `.mdp` files rendered by `@markusharnusek/markdown-plus`, and the app continues to use the package's design tokens (`--md-*`).
- Interface text is in English and German, including the controls inside notes. It is neither formal nor personal: German text avoids both "du" and "Sie". The texts of the note controls come from the package. Note content is in German unless the author requests another language.
- Every URL must work on a static host, including under a base path such as `/examnotes/`.
- Folder and file names are never displayed.

### Terminology

- **Topic:** a folder that directly contains `.mdp` files; one row of the table.
- **Note:** one `.mdp` file. The pages of a topic share their title.
- **Summary** and **exam:** the two pages of a topic, `1-SUMMARY.mdp` and `2-EXAM.mdp`.

### Known Gap

Printing is a required situation, but neither the app nor the renderer defines print styles.

## Brand Commitments

- The name is "examnotes", in lowercase.
- The logo and icon remain as they are: `assets/examnotes-logo.svg`, `assets/examnotes-icon.svg` and `app/public/favicon.svg`.

## Evidence on Hand

- Two complete topics in `app/data`, each with a summary, an exam and images: Geografie (economy) and Geschichte (Industrial Revolution).
- There are no testimonials, usage figures or study results. Do not invent any.

## Product Principles

1. **The summary and the exam belong together.** Moving between learning and testing a topic must be easy.
2. **The content leads.** Interface elements exist to find, read and practice notes.
3. **All four study situations count.** A change for one must not degrade the others.
4. **Access is immediate.** A classmate with the link can start studying without an account or setup.
5. **Content must be trustworthy.** Notes come from class material and are approved by the author before publication.

## Accessibility & Inclusion

No formal standard is set. Future work must not regress the current level: keyboard operation with visible focus, labeled controls and regions, status messages for screen readers, larger touch targets on coarse pointers, and support for the system color scheme.
