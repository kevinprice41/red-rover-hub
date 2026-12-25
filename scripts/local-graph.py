#!/usr/bin/env python3
"""Project the hub lake and serve the semantic gateway from one memory store.

The graph CLI starts projector and gateway as separate processes. With
STORE_BACKEND=memory those processes do not share records. This runner keeps
one store, projects the hub corpus, and serves the same read tools the cluster
gateway publishes.
"""

from __future__ import annotations

import os
import sys
import threading
from pathlib import Path
from typing import Any

HUB_ROOT = Path(__file__).resolve().parents[1]
GRAPH_ROOT = Path(os.environ.get("GRAPH_ROOT", HUB_ROOT.parent / "red-rover-graph"))
SRC = GRAPH_ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

os.environ.setdefault("LAKE_ROOT", str(HUB_ROOT / "corpus"))
os.environ.setdefault("STORE_BACKEND", "memory")
os.environ.setdefault("REQUIRE_AUTH", "false")
os.environ.setdefault("LISTEN_HOST", "127.0.0.1")

import uvicorn
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse

from redrover_graph.auth import AuthError
from redrover_graph.config import load_settings
from redrover_graph.gateway import READ_TOOLS, Gateway
from redrover_graph.projector import Projector
from redrover_graph.runtime import SemanticRuntime
from redrover_graph.store import open_store
from redrover_graph.watch import watch_lake


def main() -> int:
    settings = load_settings()
    store = open_store(settings)
    projector = Projector(settings, store=store)
    runtime = SemanticRuntime(settings, store=store)
    gateway = Gateway(settings, store=store)

    published = _project_and_recompute(projector, runtime, settings)
    print(published)
    if not settings.uses_s3:
        threading.Thread(target=watch_lake, args=(projector, lambda result: _derive(runtime, result)), daemon=True).start()

    host = os.environ.get("LISTEN_HOST", "127.0.0.1")
    gateway_port = int(os.environ.get("GATEWAY_PORT", "8080"))
    projector_port = int(os.environ.get("PROJECTOR_PORT", "8082"))

    threading.Thread(
        target=lambda: uvicorn.run(
            _projector_app(projector, runtime, store, settings),
            host=host,
            port=projector_port,
            log_level="info",
        ),
        daemon=True,
    ).start()
    uvicorn.run(_gateway_app(gateway, store), host=host, port=gateway_port, log_level="info")
    return 0


def _project_and_recompute(projector: Projector, runtime: SemanticRuntime, settings) -> dict[str, Any]:
    with projector.lock:
        result = projector.project_all()
        _derive(runtime, result)
        return result


def _derive(runtime: SemanticRuntime, result: dict[str, Any]) -> None:
    for product in result["products"]:
        pointer = product.get("pointer")
        if pointer and (product.get("published") or product.get("restored") or
                        not runtime.store.validation(pointer["scope"], pointer["generation"])):
            runtime.recompute(pointer["scope"], pointer["generation"])


def _health(app: FastAPI, process: str, ready_fn) -> None:
    @app.get("/healthz")
    def healthz() -> dict[str, str]:
        return {"status": "ok", "process": process}

    @app.get("/readyz")
    def readyz() -> JSONResponse:
        ready = bool(ready_fn())
        return JSONResponse({"status": "ready" if ready else "not-ready"}, status_code=200 if ready else 503)


def _gateway_app(gateway: Gateway, store) -> FastAPI:
    app = FastAPI(title="Red Rover semantic gateway", docs_url=None, redoc_url=None)
    _health(app, "gateway", store.ping)

    def _call(tool: str, arguments: dict[str, Any], authorization: str | None) -> dict[str, Any]:
        try:
            return gateway.call(tool, arguments, authorization)
        except AuthError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc
        except PermissionError as exc:
            raise HTTPException(status_code=403, detail=str(exc)) from exc
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/v1/tools/{tool}")
    def rest_tool(tool: str, arguments: dict[str, Any], authorization: str | None = Header(default=None)) -> dict[str, Any]:
        return _call(tool, arguments, authorization)

    @app.post("/mcp")
    async def mcp(request: Request, authorization: str | None = Header(default=None)) -> dict[str, Any]:
        payload = await request.json()
        method = payload.get("method")
        rpc_id = payload.get("id")
        if method == "tools/list":
            return {
                "jsonrpc": "2.0",
                "id": rpc_id,
                "result": {"tools": [{"name": name, "description": name} for name in sorted(READ_TOOLS)]},
            }
        if method == "tools/call":
            params = payload.get("params") or {}
            result = _call(params.get("name"), params.get("arguments") or {}, authorization)
            return {"jsonrpc": "2.0", "id": rpc_id, "result": result}
        return {"jsonrpc": "2.0", "id": rpc_id, "error": {"code": -32601, "message": "method not found"}}

    return app


def _projector_app(projector: Projector, runtime: SemanticRuntime, store, settings) -> FastAPI:
    app = FastAPI(title="Red Rover projector", docs_url=None, redoc_url=None)
    _health(app, "projector", store.ping)

    @app.post("/project")
    def project(productId: str | None = None) -> dict[str, Any]:
        if productId is None:
            return _project_and_recompute(projector, runtime, settings)
        if productId in {"", ".", ".."} or "/" in productId:
            raise HTTPException(400, "invalid productId")
        with projector.lock:
            result = projector.project_changes({f"documentation/products/{productId}/product.md"})
            _derive(runtime, result)
            return result

    @app.post("/rebuild")
    def rebuild() -> dict[str, Any]:
        return _project_and_recompute(projector, runtime, settings)

    return app


if __name__ == "__main__":
    raise SystemExit(main())
