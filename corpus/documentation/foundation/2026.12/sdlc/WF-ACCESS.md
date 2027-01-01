---
id: WF-ACCESS
type: Workflow
name: Label a resource and assign access
status: approved
schemaVersion: '1.0'
---

# Label a resource and assign access

## entry

Start when a foundation or product resource needs a caller-specific read or write rule.

## skills

The operator labels the resource from its address, adds optional frontmatter `labels`, assigns the user to a group and a role in the RBAC catalog, and confirms the caller can read only the allowed tree.

## tools

Document store for labels, RBAC admin routes for groups, roles, grants, and denies, and the resolve contract for the subject.

## note

A product API verifies the same issuer and calls the same RBAC resolve contract. Keycloak groups are sign-in groups only.
