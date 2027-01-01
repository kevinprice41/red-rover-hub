#!/usr/bin/env python3
"""Parse hub Kubernetes manifests and reject placeholder leftovers in base names."""

from __future__ import annotations

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = ROOT / "deploy" / "kustomize" / "base"


def main() -> int:
    files = sorted(BASE.glob("*.yaml"))
    if not files:
        print("no base manifests", file=sys.stderr)
        return 1
    for path in files:
        text = path.read_text()
        if "kind:" not in text:
            print(f"{path} is missing kind", file=sys.stderr)
            return 1
        if "darkfield" in text.lower():
            print(f"{path} still uses a leftover name", file=sys.stderr)
            return 1
        if "red-rover.svc" in text:
            print(f"{path} still points at namespace red-rover", file=sys.stderr)
            return 1
    deployment = (BASE / "deployment.yaml").read_text()
    if "semantic-gateway.foundations.svc:8080" not in deployment:
        print("deployment.yaml must call semantic-gateway.foundations.svc:8080", file=sys.stderr)
        return 1
    if "projector.foundations.svc:8080" not in deployment:
        print("deployment.yaml must call projector.foundations.svc:8080", file=sys.stderr)
        return 1
    for required in ("ISSUER_URL", "JWKS_URL", "TOKEN_AUDIENCE", "RBAC_URL"):
        if required not in deployment:
            print(f"deployment.yaml must set {required}", file=sys.stderr)
            return 1
    dockerfile = ROOT / "deploy" / "docker" / "Dockerfile"
    if not dockerfile.exists():
        print("Dockerfile missing", file=sys.stderr)
        return 1
    print(f"parsed {len(files)} manifests")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
