# examnotes

A web app for browsing and reading `.mdp` notes.

## Run

Requires Node.js 22 or later. The `@markusharnusek/markdown-plus` package is hosted on GitHub Packages, so the installation needs a GitHub token with the `read:packages` scope in `GITHUB_TOKEN`.

```sh
cd app
npm ci
npm run dev
```

`npm run build` writes the static site to `app/dist`, and `npm run preview` serves it. Set `BASE_PATH` for the build when the site is not at the root of its domain, for example `/examnotes/`.

## Languages

The interface is available in English and German. It follows the browser until the reader chooses a language in the settings. The texts are in `app/src/locales`, and `de.ts` must have the same keys as `en.ts`. The controls inside notes are translated by `@markusharnusek/markdown-plus`, which uses the same setting.

## Add notes

Run `./scripts/new-exam-note.ps1` (PowerShell) or `bash scripts/new-exam-note.sh` to create the folder and files of a new exam note. `EXAM_NOTE_WORKFLOW.md` describes the steps that follow.

Place notes in `app/data`, in any folder structure:

```
app/data/
  math/
    derivatives/
      derivatives.mdp
      graph.png
```

- Each folder that directly contains `.mdp` files is one topic, and one row of the table. When a folder contains several, the row combines their metadata, and the viewer shows links to switch between them. Files named `SUMMARY.mdp` and `EXAM.mdp`, with or without a number such as `1-`, are labeled "Summary" and "Exam" (in German, "Zusammenfassung" and "Prüfung"), and the row links to each of them.
- Image paths in a note are relative to the note's folder: `![Graph](graph.png)`. File names are case-sensitive.
- `[[Title]]` and `[[Title#Heading]]` link to another note by its title.
- The development server reloads when files change. A deployed site needs a new build.

Each file starts with its metadata:

```
#meta
title: Derivatives
subject: Math
tags: calculus, analysis
semester: 3
#metae
```

`title` and `subject` are required. The optional standard fields are `topic`, `description`, `tags`, `author`, `language`, `created`, `updated`, `exam` (dates as `YYYY-MM-DD`) and `difficulty` (1 to 5). The table groups the topics by subject, with the latest test first, and shows the title (as "Name"), description and exam date. The search covers these fields, `topic`, `tags`, `author`, custom fields and the headings of the notes, but not `language`, `created`, `updated` and `difficulty`. Folder and file names are never displayed. Notes without a title appear as "Untitled" (in German, "Ohne Titel"), and the browser console lists all metadata problems.
