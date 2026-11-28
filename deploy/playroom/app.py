"""Production adapter for the pinned Playroom distribution served through Caddy."""
import os
from pathlib import Path

from playroom.live_local import create_live_local_app

HOST = "playroom.nhkhuy.run.place"


def create_app():
    # Reuse Playroom's static serving, SPA fallback, traversal checks and storage
    # separation, but not the local CLI (which uses insecure HTTP cookies).
    data = Path(os.environ.get("PLAYROOM_DATA_DIR", "/var/lib/nhkhuy-playroom"))
    frontend = Path(os.environ.get(
        "PLAYROOM_FRONTEND_DIST", "/opt/nhkhuy-playroom/current/frontend/dist",
    ))
    app = create_live_local_app(data, frontend_dist=frontend)
    app.state.secure_cookies = True
    app.state.allowed_hosts = {HOST, "127.0.0.1"}
    return app
