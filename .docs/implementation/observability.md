# Observability

## Health

`GET /healthz` returns `{ status: "ok", process: "document-hub" }`.

`GET /readyz` returns 200 `ready` or 503 `not-ready` from `lake.ping()`. Filesystem ping lists `LAKE_ROOT`. S3 ping lists `documentation/`.

Cluster probes use those two paths.

## Status

`GET /v1/status` reports lake kind, gateway ready, projector configured, and product ids. It does not authenticate.

`GET /api/session` repeats that body and overwrites `gateway` with a live `/readyz` probe.

## Traces

`startTelemetry` runs only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set. It starts a Node SDK with OTLP gRPC traces and HTTP instrumentation. Service name is `OTEL_SERVICE_NAME` or `document-hub`. Request bodies stay out.

The Deployment does not set OTLP env.

## Metrics and logs

There is no `/metrics` route. The process logs `product document service listening on <port>` at start. Hydration prints ledger rows as JSON. There is no structured request log in the hub service.
