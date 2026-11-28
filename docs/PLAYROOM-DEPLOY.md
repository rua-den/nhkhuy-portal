# Playroom deployment

The portal links to Playroom, but it is not a second login to the same application.
The portal owns the private card; Playroom owns its login, SQLite database and model
credentials. Playroom runs on its own HTTPS origin so the existing relative API
paths, same-origin checks and secure host-only session continue working unchanged.

This integration does not auto-install Playroom on the VPS. The existing portal
CI deployment still has its own policy; do not merge a release PR on the assumption
that a push to main is staging-only.

## Prepare and smoke-test first

On a machine with Node 22, Python 3.12 via uv, and network access for package
downloads, stage a fresh release at a final absolute pathname. Do not move the
virtual environment after creating it. The command pins the exact upstream
Playroom source and dependency lockfiles, and never activates the result.

```sh
bash deploy/playroom/prepare-release.sh /opt/nhkhuy-playroom/releases/53b5199
```

Create a dedicated system service account `nhkhuy-playroom`. Provision
`/var/lib/nhkhuy-playroom` owned by that service user with mode `0700`.
Use a separate data directory from the portal. Before any owner migration, back
up the Playroom SQLite database and secrets with the Playroom backup procedure;
never copy databases, exports, or API keys into the checkout.

Install the documented service template, point `/opt/nhkhuy-playroom/current`
to the tested release and bootstrap the first owner interactively as the service
user, not through an HTTP endpoint:

```sh
sudo -u nhkhuy-playroom /opt/nhkhuy-playroom/current/.venv/bin/playroom-owner \
  create-owner --database-url /var/lib/nhkhuy-playroom/playroom.sqlite3 --email owner@example.com
```

Use the real owner address; do not use the demo account. Start
`nhkhuy-playroom.service` and check `curl --fail http://127.0.0.1:4190/health`.
Confirm port 4190 binds only to loopback. Existing services or ports must not
be changed to make room: resolve any collision before proceeding.

## Publish only after staging

Verify DNS and review the existing Caddy configuration. Back it up; import only
the additive site block in `deploy/playroom/Caddyfile.import.example`, run
`caddy validate` and reload only on success. Smoke-test login and reload at
`https://playroom.nhkhuy.run.place` without sending any model requests. Verify
invalid origins are rejected and the session cookie is Secure, HttpOnly,
SameSite=Strict and host-only. Do not trust proxy headers from non-loopback peers.

Once healthy, set `PLAYROOM_PUBLIC_URL=https://playroom.nhkhuy.run.place` in
the portal env and restart the portal so its private service listing shows the card.
If you need to roll back, first remove that setting, then restore the previous
Caddy config and release symlink. Restore a matching SQLite backup before using an
older Playroom release if the deployed release migrated the schema. Do not roll
back or overwrite storage just to hide the portal card.
