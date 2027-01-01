#!/usr/bin/env python3
"""Open a GitOps pull request that pins the document-hub digest."""

from __future__ import annotations

import json
import os
import pathlib
import subprocess
import tempfile
import textwrap

ROOT = pathlib.Path(__file__).resolve().parents[1]


def run(args: list[str], cwd: pathlib.Path | None = None) -> None:
    subprocess.run(args, cwd=cwd, check=True)


def main() -> None:
    repo = os.environ["GITOPS_REPOSITORY"]
    client = os.environ["CLIENT_ID"]
    environment = os.environ["ENVIRONMENT_ID"]
    image = os.environ["IMAGE"]
    digest = os.environ["DIGEST"]
    env_id = f"{client}-{environment}"
    branch = f"promote-document-hub-{digest.replace(':', '-')[:20]}"

    with tempfile.TemporaryDirectory() as tmp:
        dest = pathlib.Path(tmp) / "gitops"
        run(["gh", "repo", "clone", repo, str(dest)])
        product = dest / "environments" / env_id / "products" / "document-hub"
        product.mkdir(parents=True, exist_ok=True)
        overlay = textwrap.dedent(
            f"""\
            apiVersion: kustomize.config.k8s.io/v1beta1
            kind: Kustomization
            namespace: foundations
            resources:
              - serviceaccount.yaml
              - deployment.yaml
              - service.yaml
              - ingress.yaml
              - configmap.yaml
            images:
              - name: red-rover/document-hub
                newName: {image}
                digest: {digest}
            """
        )
        (product / "kustomization.yaml").write_text(overlay)
        for name in ("serviceaccount.yaml", "deployment.yaml", "service.yaml", "ingress.yaml"):
            (product / name).write_text((ROOT / "deploy" / "kustomize" / "base" / name).read_text())
        ingress = (product / "ingress.yaml").read_text().replace(
            "hub.internal.example.invalid",
            f"hub.internal.{env_id}.example",
        )
        (product / "ingress.yaml").write_text(ingress)
        config = textwrap.dedent(
            f"""\
            apiVersion: v1
            kind: ConfigMap
            metadata:
              name: document-hub
              namespace: foundations
            data:
              environmentId: {env_id}
              foundationBucket: REPLACE_WITH_FOUNDATION_DOCS_BUCKET
              productBucket: REPLACE_WITH_PRODUCT_DOCS_BUCKET
            """
        )
        (product / "configmap.yaml").write_text(config)
        kustomization = dest / "environments" / env_id / "products" / "kustomization.yaml"
        current = kustomization.read_text() if kustomization.exists() else "resources: []\n"
        if "document-hub" not in current:
            if "resources: []" in current:
                current = current.replace("resources: []", "resources:\n  - document-hub")
            else:
                current = current.rstrip() + "\n  - document-hub\n"
            kustomization.write_text(current)
        run(["git", "checkout", "-b", branch], cwd=dest)
        run(["git", "add", f"environments/{env_id}/products"], cwd=dest)
        status = subprocess.check_output(["git", "status", "--porcelain"], cwd=dest, text=True)
        if not status.strip():
            print("no gitops changes")
            return
        run(["git", "commit", "-m", f"Promote document-hub {digest}"], cwd=dest)
        run(["git", "push", "-u", "origin", branch], cwd=dest)
        body = {
            "title": f"Promote document-hub to {env_id}",
            "body": f"Pin `{image}@{digest}` for the document hub workbench.",
            "head": branch,
            "base": "main",
        }
        pathlib.Path("/tmp/pr.json").write_text(json.dumps(body))
        run(["gh", "pr", "create", "--repo", repo, "--title", body["title"], "--body", body["body"], "--head", branch])


if __name__ == "__main__":
    main()
