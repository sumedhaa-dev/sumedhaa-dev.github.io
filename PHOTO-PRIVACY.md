# Publishing photographs

Keep originals outside the checkout, for example in ~/Pictures/Portfolio Originals.
Check who has access to that folder and its cloud backups. Use a trusted still image.
Review faces and consent, reflections, signs, IDs, addresses, schedules and location clues.
Post travel photos after leaving. Avoid names, dates and locations in public filenames.
Public images can be copied, identified or reused even when metadata is removed.

## Import on macOS

Use Python 3.9+, Swift command line tools and Hugo Extended with WebP support.
From the repository root, run

```sh
python3 scripts/privacy/import_photo.py "$HOME/Pictures/Portfolio Originals/Dance/performance.jpg" dance stage-portrait
```

Choose dance, travel, home, newsletter, story or resume and a new lowercase hyphenated slug.
The importer writes a single reviewed-size WebP under assets/images. Inspect it
before staging. Importing does not insert a photo into a page. Use the resource
pattern in layouts/dance/list.html with descriptive alt text. The optional
remove-dance-background.swift script recreates the private cutout from the
original dance JPEG and overwrites the private PNG.

## Checks

This checkout has a local pre-commit hook. On a fresh clone, inspect .githooks
and scripts before enabling them. If you already use custom hooks, integrate
the check into those hooks instead of replacing them.

```sh
git config --local core.hooksPath .githooks
python3 -m unittest discover -s tests -p test_photo_guard.py
python3 scripts/privacy/photo_guard.py index
```

Review staged filenames and content before committing. The guard checks common
photo formats, paths, WebP chunks and dimensions. It cannot detect private
details in visible pixels, text, embedded data, or every disguised file.
GitHub Actions checks the repository and Pages output after push. Never rely
on that to keep a file out of Git history. If a private file is pushed,
treat it as exposed even after removing it from the latest version.
