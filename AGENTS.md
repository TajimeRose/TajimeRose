# Agent Instructions

This repository generates a public GitHub Profile README from structured configuration and a private portrait source.

## Source of Truth

- Edit public profile content in `profile.config.json`.
- Generate contribution cards with `npm run cards`, then regenerate the README with `npm run generate:readme`.
- The cards use the public GitHub avatar; the optional legacy ASCII hero still uses a private input.
- Do not hand-edit files in `assets/hero/`; they are generated.
- A generated profile `README.md` contains a notice at the top. Regenerate it instead of manually changing generated sections.

## Privacy

- Never copy or commit the original portrait.
- Prefer a portrait path outside the repository.
- Only generated ASCII SVG assets may be committed.
- Never add credentials, private email addresses, or unpublished project information to the profile without explicit approval.

## Quality Checks

Run these commands after changes:

```bash
npm run check
```

For visual changes, render and inspect desktop/mobile plus dark/light SVG variants.

## GitHub Profile Constraints

- Keep cards readable at GitHub's desktop and mobile profile widths.
- Preserve `<picture>` sources for dark/light variants and reduced-motion styles inside SVGs.
- Keep generated activity inside its bounded marker block.
- Do not hand-edit SVGs in `assets/contributions/`; the scheduled refresh overwrites them.
- Stack marks are from [Simple Icons](https://github.com/simple-icons/simple-icons/tree/14.15.0) (CC0; individual marks may be trademarked).
