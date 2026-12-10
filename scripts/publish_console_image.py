#!/usr/bin/env python3
"""Publish original, inspected Console OCI bytes through the pinned ORAS tools."""

import os
from pathlib import Path
import re
import subprocess
import sys

from registry_visibility import RegistryRead
from release_content import blob, publication_graph, strict_json


REPOSITORY = "stellwerk-labs/platform-orchestrator-frontend"
IMAGE = "ghcr.io/" + REPOSITORY


def push_graph(layout, report, image, reader, oras_options=()):
    leaves, manifests, root = publication_graph(layout, report)
    repository, tag = image.rsplit(":", 1)
    reader.require_unused_tag(tag)
    for kind, descriptor in ([("blob", item) for item in leaves]
                             + [("manifest", item) for item in [*manifests, root]]):
        digest, size, media = (descriptor[key] for key in ("digest", "size", "mediaType"))
        raw_path = layout / "blobs/sha256" / digest[7:]
        reference = tag if descriptor is root else digest
        destination = image if descriptor is root else repository + "@" + digest
        options = [*oras_options, "--descriptor", "--media-type", media]
        if kind == "blob":
            options += ["--size", str(size)]
        print(f"Publishing OCI {kind} {reference} with digest {digest}", flush=True)
        raw = subprocess.check_output(["oras", kind, "push", *options, destination, str(raw_path)], timeout=120)
        receipt = strict_json(raw)
        if any(receipt.get(key) != descriptor[key] for key in ("digest", "size", "mediaType")):
            raise ValueError(f"ORAS {kind} receipt does not bind {digest}")
        reader.wait(kind + "s", reference, descriptor, blob(layout, descriptor) if kind == "manifest" else None)
    reader.wait("manifests", root["digest"], root, blob(layout, root))


def main():
    if len(sys.argv) != 4:
        raise ValueError("usage: publish_console_image.py LAYOUT REPORT EXPECTED_DIGEST")
    layout, report_path, expected = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    tag = os.environ.get("RELEASE_VERSION", "")
    if (os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("GITHUB_REPOSITORY") != REPOSITORY
            or not layout.is_absolute() or not report_path.is_absolute()
            or not re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+(?:-rc\.[0-9]+)?", tag)
            or not re.fullmatch(r"sha256:[0-9a-f]{64}", expected)):
        raise ValueError("only the approved Console workflow may publish its exact OCI image")
    report = strict_json(report_path.read_bytes())
    if report["index"] != expected:
        raise ValueError("inspected Console image differs from approved digest")
    push_graph(layout, report, IMAGE + ":" + tag, RegistryRead.ghcr(REPOSITORY))


if __name__ == "__main__":
    main()
