"""Exercise the exact pinned Playroom app on an isolated loopback listener."""
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

from playroom.auth import create_owner
from playroom.db import connect, migrate
from portal_playroom import HOST

EMAIL = "playroom-smoke@example.invalid"
PASSWORD = "synthetic-ci-account-only"
ORIGIN = f"https://{HOST}"


def request(port, method, path, headers=None, body=None):
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
    try:
        connection.request(method, path, body, headers or {})
        response = connection.getresponse()
        return response.status, response.getheaders(), response.read()
    finally:
        connection.close()


def main():
    with tempfile.TemporaryDirectory(prefix="playroom-deploy-smoke-") as directory:
        root = Path(directory)
        data = root / "data"
        data.mkdir(mode=0o700)
        db = connect(str(data / "playroom.sqlite3"))
        try:
            migrate(db)
            create_owner(db, EMAIL, PASSWORD, is_admin=True)
        finally:
            db.close()
        port = int(os.environ.get("PLAYROOM_SMOKE_PORT", "4190"))
        env = dict(os.environ, PLAYROOM_DATA_DIR=str(data),
                   PLAYROOM_FRONTEND_DIST=str(Path("frontend/dist").resolve()))
        with (root / "uvicorn.log").open("w", encoding="utf8") as log:
            server = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "portal_playroom:create_app", "--factory",
                 "--host", "127.0.0.1", "--port", str(port), "--proxy-headers",
                 "--forwarded-allow-ips", "127.0.0.1"], env=env, stdout=log,
                stderr=subprocess.STDOUT,
            )
            try:
                for _ in range(100):
                    try:
                        if request(port, "GET", "/health")[0] == 200:
                            break
                    except OSError:
                        pass
                    if server.poll() is not None:
                        raise RuntimeError("Playroom exited during startup")
                    time.sleep(0.1)
                else:
                    raise RuntimeError("Playroom readiness timeout")

                forwarded = {"Host": HOST, "X-Forwarded-Proto": "https"}
                status, headers, _ = request(port, "GET", "/", forwarded)
                assert status == 200
                headers = {name.lower(): value for name, value in headers}
                assert headers["content-security-policy"] == "frame-ancestors 'none'"
                assert headers["x-frame-options"] == "DENY"
                assert headers["x-content-type-options"] == "nosniff"
                status, headers, _ = request(port, "GET", "/api/auth/me", forwarded)
                assert status == 401
                assert dict(headers).get("cache-control") == "no-store"
                assert request(port, "GET", "/", {"Host": "wrong.example"})[0] == 400
                assert request(port, "GET", "/api/not-a-route", forwarded)[0] == 404
                login = json.dumps({"email": EMAIL, "password": PASSWORD})
                fields = dict(forwarded, **{"Content-Type": "application/json"})
                assert request(port, "POST", "/api/auth/login",
                               dict(fields, Origin="https://wrong.example"), login)[0] == 403
                status, headers, _ = request(port, "POST", "/api/auth/login",
                                             dict(fields, Origin=ORIGIN), login)
                assert status == 200, status
                cookie = next(v for k, v in headers if k.lower() == "set-cookie")
                flags = cookie.lower()
                assert all(f in flags for f in ("secure", "httponly", "samesite=strict", "path=/"))
                assert "domain=" not in flags
                auth = dict(forwarded, Cookie=cookie.split(";", 1)[0])
                status, _, body = request(port, "GET", "/api/auth/me", auth)
                assert status == 200 and json.loads(body)["email"] == EMAIL
                status, _, _ = request(port, "POST", "/api/auth/logout", dict(auth, Origin=ORIGIN))
                assert status == 204
                assert request(port, "GET", "/api/auth/me", auth)[0] == 401
                print("Playroom loopback startup, built SPA, host/origin, cookie, login and logout passed.")
            except Exception:
                print((root / "uvicorn.log").read_text(encoding="utf8"))
                raise
            finally:
                try:
                    server.terminate()
                    server.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait()


if __name__ == "__main__":
    main()
