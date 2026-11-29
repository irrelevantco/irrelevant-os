"""Real private-worker HTTP boundary checks; no hosted services or model downloads."""
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request

class WorkerBoundary(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.token = secrets.token_urlsafe(40)
        port = Path(cls.temp.name) / "port"
        env = {key: value for key, value in os.environ.items() if key in {"PATH", "HOME", "USERPROFILE", "SystemRoot", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "APPDATA", "LOCALAPPDATA", "LD_LIBRARY_PATH"}}
        env.update(CUT_DATA_DIR=cls.temp.name, CUT_INTEGRATION_TOKEN=cls.token, HF_HUB_OFFLINE="1")
        cls.log_path=Path(cls.temp.name) / "startup.log"
        cls.log=cls.log_path.open("wb")
        cls.process = subprocess.Popen([sys.executable, "modules/cut/run.py", str(port)], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=cls.log, env=env)
        cls.base = None
        for _ in range(100):
            if cls.process.poll() is not None:
                cls.log.close()
                detail=cls.log_path.read_text(errors="replace")[-2500:]
                cls.temp.cleanup()
                raise RuntimeError("Worker runtime unavailable: " + detail)
            if port.exists():
                cls.base = "http://127.0.0.1:" + port.read_text()
                try:
                    if cls.request("/api/session", {"x-cut-session": cls.token})[0] == 200:
                        break
                except OSError:
                    pass
            time.sleep(.1)
        else:
            raise RuntimeError("Worker startup timed out")

    @classmethod
    def tearDownClass(cls):
        cls.process.stdin.close()
        try:
            cls.process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            cls.process.kill()
            cls.process.wait()
        cls.log.close()
        cls.temp.cleanup()

    @classmethod
    def request(cls, path, headers=None, method="GET", data=None):
        request = urllib.request.Request(cls.base + path, headers=headers or {}, method=method, data=data)
        try:
            response = urllib.request.urlopen(request, timeout=3)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read()

    def test_no_public_session_or_assets(self):
        for path in ["/", "/api/session", "/api/projects", "/static/studio.js"]:
            self.assertEqual(self.request(path)[0], 401)

    def test_cookie_cannot_replace_server_header(self):
        self.assertEqual(self.request("/api/session", {"Cookie": "cut_session=" + self.token})[0], 401)

    def test_private_session_exposes_no_credentials(self):
        status, headers, body = self.request("/api/session", {"x-cut-session": self.token})
        self.assertEqual(status, 200)
        self.assertNotIn("Set-Cookie", headers)
        self.assertNotIn(self.token.encode(), body)
        self.assertEqual(set(json.loads(body)), {"engine", "desktop"})

    def test_cross_site_write_is_rejected(self):
        headers = {"x-cut-session": self.token, "x-cut-request": "studio", "Content-Type": "application/json", "Origin": "https://untrusted.example"}
        self.assertEqual(self.request("/api/projects", headers, "POST", b'{"name":"fixture"}')[0], 403)

    def test_write_requires_intent_header(self):
        self.assertEqual(self.request("/api/projects", {"x-cut-session": self.token, "Content-Type": "application/json"}, "POST", b'{"name":"fixture"}')[0], 403)

if __name__ == "__main__":
    unittest.main(verbosity=2)
