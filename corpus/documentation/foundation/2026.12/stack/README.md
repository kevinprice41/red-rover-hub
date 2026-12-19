# Factory stack contracts

The opinionated stack a factory release describes, independent of what one environment installed.

| Id | Name | Depends on |
| --- | --- | --- |
| [STACK-CONTROL-PLANE](STACK-CONTROL-PLANE.md) | Control plane | — |
| [STACK-DATA-PLANE](STACK-DATA-PLANE.md) | Data plane | STACK-CONTROL-PLANE |
| [STACK-HARNESS](STACK-HARNESS.md) | Agent harness | STACK-CONTROL-PLANE, STACK-DATA-PLANE |
| [STACK-OBSERVABILITY](STACK-OBSERVABILITY.md) | Observability | STACK-CONTROL-PLANE, STACK-DATA-PLANE |
