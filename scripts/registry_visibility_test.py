#!/usr/bin/env python3
"""Exercise Console's registry reader over real loopback HTTP connections."""

import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
import unittest
from urllib.error import URLError
from urllib.request import build_opener

from registry_visibility import NoRedirect, RegistryRead


REPO = "local/console"
MEDIA = "application/vnd.oci.image.index.v1+json"
ORIGINAL = b'{"schemaVersion":2}'
DESCRIPTOR = {"digest": "sha256:" + hashlib.sha256(ORIGINAL).hexdigest(),
              "size": len(ORIGINAL), "mediaType": MEDIA}


class RegistryHandler(BaseHTTPRequestHandler):
    def respond(self, status, body=b"", media="application/json", headers=None):
        self.send_response(status)
        self.send_header("Content-Type", media)
        self.send_header("Content-Length", str(len(body)))
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_GET(self):
        state = self.server.state
        state["paths"].append(self.path)
        mode = state["mode"]
        if mode == "redirect" and self.path != "/capture":
            self.respond(302, headers={"Location": self.server.base + "/capture"})
        elif mode == "auth":
            self.respond(401)
        elif mode == "untyped-missing":
            self.respond(404, b"{}")
        elif mode == "missing" or mode == "first-missing" and len(state["paths"]) == 1:
            self.respond(404, json.dumps({"errors": [{"code": "MANIFEST_UNKNOWN"}]}).encode())
        else:
            body = ORIGINAL.replace(b"2", b"3") if mode == "wrong-bytes" else ORIGINAL
            digest = "sha256:" + "0" * 64 if mode == "wrong-digest" else DESCRIPTOR["digest"]
            self.respond(200, body, MEDIA, {"Docker-Content-Digest": digest})

    def log_message(self, *_args):
        pass


class VisibilityTests(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), RegistryHandler)
        self.server.state = {"mode": "normal", "paths": []}
        self.server.base = f"http://127.0.0.1:{self.server.server_port}"
        self.reader = RegistryRead(self.server.base, REPO, "fixture-bearer")
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join, 2)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def test_exact_manifest_and_temporary_typed_not_found(self):
        self.server.state["mode"] = "first-missing"
        self.reader.wait("manifests", "good", DESCRIPTOR, ORIGINAL, seconds=2)
        self.assertEqual(len(self.server.state["paths"]), 2)

    def test_unused_tag_requires_typed_manifest_error(self):
        self.server.state["mode"] = "missing"
        self.reader.require_unused_tag("candidate")
        self.server.state["mode"] = "untyped-missing"
        with self.assertRaisesRegex(ValueError, "absence was not proven"):
            self.reader.require_unused_tag("candidate")
        self.server.state["mode"] = "normal"
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.reader.require_unused_tag("candidate")

    def test_indefinite_absence_fails(self):
        self.server.state["mode"] = "missing"
        with self.assertRaisesRegex(ValueError, "not independently visible"):
            self.reader.wait("manifests", "good", DESCRIPTOR, ORIGINAL, seconds=0)
        self.assertEqual(len(self.server.state["paths"]), 1)

    def test_identity_auth_and_redirect_fail_without_retries(self):
        for mode, error in (("wrong-digest", "differs from inspected"),
                            ("wrong-bytes", "differs from inspected"),
                            ("auth", "not independently visible"),
                            ("untyped-missing", "not independently visible"),
                            ("redirect", "not independently visible")):
            with self.subTest(mode=mode):
                self.server.state.update(mode=mode, paths=[])
                with self.assertRaisesRegex(ValueError, error):
                    self.reader.wait("manifests", "good", DESCRIPTOR, ORIGINAL, seconds=2)
                self.assertEqual(self.server.state["paths"], [f"/v2/{REPO}/manifests/good"])

    def test_token_reader_refuses_redirect(self):
        self.server.state["mode"] = "redirect"
        with self.assertRaises(URLError):
            build_opener(NoRedirect).open(self.server.base + "/token", timeout=1)
        self.assertEqual(self.server.state["paths"], ["/token"])

    def test_transport_error_fails(self):
        self.server.shutdown()
        self.server.server_close()
        with self.assertRaises(URLError):
            self.reader.wait("manifests", "good", DESCRIPTOR, ORIGINAL, seconds=2)


if __name__ == "__main__":
    unittest.main()
