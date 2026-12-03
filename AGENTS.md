# NHKHUY Portal
- Work on a feature branch unless asked otherwise. A merge to main can deploy to the VPS; do not deploy or change production configuration as part of feature development.
- Keep the existing owner-only session gate, secure production cookies and CSRF checks. Portal login returns to Home; owner tools are discoverable from Home rather than requiring memorized URLs.
- Keep the default portal install dependency-free on the pinned Node runtime. For the web clip MVP, keep prompt parsing, playback, and rendering in the browser. Do not add a public render API, server-side FFmpeg, provider credentials or a background job queue without a separate decision.
- Keep project JSON from the first MVP readable. Do not commit auth databases, production logs, secrets, exported clips, or dependency/runtime bundles.
- For clip visuals/timing use the repo skill in `.agents/skills/xuong-clip-scene-quality/SKILL.md`. Run `npm run check && npm test`. For visible clip or login changes also run the browser smoke described in `docs/clip-studio-web.md`.
