#!/usr/bin/env python3
"""Read back the immutable Console OCI graph from its registry."""

import re
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

from release_content import strict_json


OCI_MEDIA = "application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *_args, **_kwargs):
        return None


class RegistryRead:
    """Observe only the admitted repository via unauthenticated or anonymous HTTPS."""

    def __init__(self, base, repository, token=None):
        self.endpoint = f"{base}/v2/{repository}"
        self.token = token
        self.opener = build_opener(NoRedirect)

    @classmethod
    def ghcr(cls, repository):
        reader = cls("https://ghcr.io", repository)
        query = urlencode({"service": "ghcr.io", "scope": f"repository:{repository}:pull"})
        with reader.opener.open(f"https://ghcr.io/token?{query}", timeout=10) as response:
            reader.token = strict_json(response.read(65536))["token"]
        if not isinstance(reader.token, str) or not re.fullmatch(r"[!-~]{1,16384}", reader.token):
            raise ValueError("invalid anonymous registry token")
        return reader

    def request(self, kind, reference):
        headers = {"Accept": OCI_MEDIA}
        if self.token:
            headers["Authorization"] = "Bearer " + self.token
        method = "GET" if kind == "manifests" else "HEAD"
        request = Request(f"{self.endpoint}/{kind}/{reference}", headers=headers, method=method)
        return self.opener.open(request, timeout=10)

    def require_unused_tag(self, tag):
        try:
            with self.request("manifests", tag):
                raise ValueError("registry destination tag already exists")
        except HTTPError as error:
            with error:
                missing = self.manifest_unknown(error)
            if not missing:
                raise ValueError("registry destination tag absence was not proven") from error

    @staticmethod
    def manifest_unknown(error):
        if error.code != 404:
            return False
        errors = strict_json(error.read(4096)).get("errors", [])
        return bool(errors) and all(item.get("code") == "MANIFEST_UNKNOWN" for item in errors)

    def wait(self, kind, reference, descriptor, original=None, *, seconds=30):
        deadline = time.monotonic() + seconds
        while True:
            try:
                with self.request(kind, reference) as response:
                    if (response.status != 200
                            or response.headers.get("Docker-Content-Digest") != descriptor["digest"]
                            or response.headers.get("Content-Length") != str(descriptor["size"])
                            or (original is not None and
                                (response.headers.get_content_type() != descriptor["mediaType"]
                                 or response.read(descriptor["size"] + 1) != original))):
                        raise ValueError(f"registry {kind}/{reference} differs from inspected content")
                return
            except HTTPError as error:
                with error:
                    missing = self.manifest_unknown(error) if kind == "manifests" else error.code == 404
                    if not missing or time.monotonic() >= deadline:
                        raise ValueError(f"registry {kind}/{reference} is not independently visible") from error
                time.sleep(min(1, max(0, deadline - time.monotonic())))
