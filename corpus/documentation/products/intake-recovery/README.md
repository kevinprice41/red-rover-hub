# Intake recovery

A returning applicant resumes an active draft. This product files the full chain from interview evidence through release and the next discovery run.

Pin: factory `2026.12`, platform `env-184`. See [product.md](product.md).

| Collection | Documents |
| --- | --- |
| [discovery/](discovery/README.md) | RUN-015 |
| [evidence/](evidence/README.md) | SRC-01 |
| [requirements/](requirements/README.md) | REQ-014 |
| [product-design/](product-design/README.md) | FLOW-03 |
| [components/](components/README.md) | RecoveryCard |
| [domain/](domain/README.md) | OP-resumeDraft |
| [services/](services/README.md) | SVC-recovery |
| [architecture/](architecture/README.md) | ADR-007 |
| [specifications/](specifications/README.md) | SPEC-recovery-api |
| [work/](work/README.md) | TASK-resume |
| [code-symbols/](code-symbols/README.md) | SYM-recovery-handler |
| [tests/](tests/README.md) | TEST-52 |
| [changes/](changes/README.md) | CHG-042 |
| [releases/](releases/README.md) | REL-018 |
| [signals/](signals/README.md) | SIG-completion |

Walk: SRC-01 supports REQ-014; FLOW-03 satisfies REQ-014 and uses RecoveryCard; ADR-007 conforms to foundation ownership and domain API rules; OP-resumeDraft is allocated to SVC-recovery; TEST-52 verifies REQ-014.AC-1; REL-018 is measured by SIG-completion; RUN-015 cites SRC-01 and SIG-completion.
