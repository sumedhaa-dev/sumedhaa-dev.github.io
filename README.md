# Sumedhaa’s portfolio

A self-contained Hugo site. Use Python 3.9+, Chrome or Chromium, and the Hugo Extended version pinned in [the Pages workflow](.github/workflows/hugo.yaml).

```sh
hugo server -D                      # Preview with drafts
python3 scripts/verify.py --browser # Run the same checks as CI
```

## Edit the site

- `data/profile.yml` — name, Malayalam spelling, pronunciation, etymology, email and social links. Set `show_on_home` on a social link to include it in the last chapter.
- `data/home.yml` — homepage introduction and career chapters.
- `data/navigation.yml` — navigation links. A `summary` includes a page in the previous/next navigation.
- `data/travel.yml` — travel journal categories and the visited places shown on the map. Each travel post’s `travelCategory` must exactly match a category title here.
- `data/resume.yml` — résumé roles, skills, certifications, education, recognition, and volunteering. Add each role once under `experience` in display order. Keep each highlight’s `heading` and `text` together. Education entries follow the roles.
- `content/resume/_index.md` — résumé page title, introduction, and PDF link.
- `content/story/_index.md` — Story page text and search description.
- `content/travel/` — travel journal entries.
- `content/newsletter/_index.md` — Substack publication and featured letter.
- `data/dance.yml` and `content/dance/_index.md` — Instagram destination, portrait description and page copy.
- `i18n/en.yaml` — shared button text, interface labels and accessibility strings.
- `data/scenes.yaml` — automatic scene boundaries in decimal hours, manual lighting presets and animation timing. For example, 15.75 means 3:45 pm in the visitor’s local time.
- `config/_default/params.yaml` — default metadata and favicon.
- `layouts/` — page structure and reusable visual components. Page copy should usually be changed in `data/` or `content/`, rather than in a template.
- `config/_default/hugo.yaml` — site URL, title and Hugo options.

If you change the site’s name, update both `data/profile.yml` and `config/_default/hugo.yaml` (`title`).

## Add a travel post

```sh
hugo new content/travel/my-trip.md
```

The travel archetype starts with `Within India`; change `travelCategory` to `International Trips` for an overseas trip. Set `draft: true` in the story’s front matter to hide it (the default) or `draft: false` to publish it. Map destinations remain visible and link only to published stories. Preview the public view with `hugo server` and include drafts with `hugo server -D`. Keep original photos outside the repository. Follow the [photo privacy guide](PHOTO-PRIVACY.md) to prepare a public copy.

```sh
python3 scripts/privacy/import_photo.py "$HOME/Pictures/Portfolio Originals/Travel/photo.jpg" travel evening-walk
```

## Update the visited places map

Edit `map.places` in `data/travel.yml` to add, remove, or update a destination. Each place needs a name, country, region, travel category, and decimal latitude and longitude. The optional `url` links the place to a travel story.

For an Indian destination, set `region: India` and provide its state or union territory in `state`. If it is a new state or union territory, add its name to `map.indian_states` so it appears in the grouped list. For an international destination, use an existing region or add the new region name to `map.regions`.

Example:

```yaml
- name: Mahabaleshwar
  country: India
  region: India
  state: Maharashtra
  category: Within India
  latitude: 17.9307
  longitude: 73.6477
```

Coordinates place the marker on the map; destinations close together may be spaced apart visually while leader lines indicate their locations. Keep the latitude and longitude accurate even when several places share a small area.

## Verification

The verification command tests the code, scans staged files for private media, builds into a temporary folder and checks the output for privacy, links, assets, metadata and XML. Stage intended changes before the final scan. Use `--output` with an empty directory to keep the checked build.

Chrome runs in a temporary profile against a loopback server. The checks cover desktop and mobile layouts, all three lighting modes, chapter scrolling, résumé controls and the travel map. Set `CHROME_BIN` for a custom browser path. Omit `--browser` for a quick local check.

## Code map

- `assets/js/harbour/index.js` coordinates the canvas renderers. Hugo bundles them into one script.
- `assets/js/lighting.js` calculates scenes and transitions. `scene.js` handles the clock, session storage and page controls.
- `layouts/partials/` contains components, navigation and illustrations. Register new stylesheets in `styles.html` to control cascade order.
- `assets/css/themes/scenes.css` defines shared palettes.
- `scripts/` contains privacy, validation and deployment tooling. `tests/` contains unit and integration tests.

## Coding conventions

- Keep related files together. Create a directory when a feature has several parts.
- Pass inputs to calculations and keep browser or network access at the edges.
- Use camelCase in JavaScript and snake_case in Python. Follow `.editorconfig` for indentation.
- Prefer descriptive names and early returns. Explain unusual decisions in comments.
- Keep copy in content, data or translations. Add a test when behavior changes.

## Production releases

The `hugo` branch is the production source. Pull requests run verification only. Production runs serialize verification, Pages deployment and release publication. The deploy job checks that the commit is still the branch tip. After Pages succeeds, the release job compares the live HTML pages, JavaScript and CSS with the build using SHA-256. It retries stale responses before blocking publication. Only the release job has repository write access.

The first successful deployment starts at `v1.0.0`. For later releases, choose the increment using the **final commit subject on hugo**. For squashed changes, check the squash title before merging.

| Commit subject | Change | Example from v1.2.3 |
| --- | --- | --- |
| Fix first-load harbour lighting | Patch, the default | v1.2.4 |
| [minor] Add a project gallery | Minor feature | v1.3.0 |
| [major] Replace public URL structure | Major change | v2.0.0 |

Each release has an annotated Git tag at the deployed SHA, a link to the workflow run and GitHub-generated notes. Check the live site and the GitHub Releases entry after publishing.

- **Failed checks or deployment** — Fix the issue and retry the current branch. These failures create no version.
- **Failed release after successful deployment** — The site may already be live. Re-run the failed release job promptly. It reuses the existing tag and skips an already published release. Check repository token permissions and tag rules if publication is blocked.
- **Rollback** — Revert the offending change through a new pull request to `hugo`. Verify and deploy the revert as a new patch. Never move or delete existing production tags to roll back.

## Licensing

The site code uses the [MIT license](LICENSE). Some foundational styles and templates are adapted from [Charlolamode](licenses/charlolamode.txt).

**Personal content and branding are excluded from the MIT license.** Sumedhaa reserves all rights to her photographs, original writing, résumé content and branding, including the Malayalam monogram and Between Things logos. See the [personal content notice](LICENSE) for details.

The [bundled fonts](static/fonts/) include their own license files. GSAP and ScrollTrigger retain their [GreenSock license](https://gsap.com/standard-license) notices in [the vendor files](static/js/vendor/).
