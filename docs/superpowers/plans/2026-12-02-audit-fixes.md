# Audit Fixes Implementation Plan

**Goal:** Resolve the five reported reset, permission, draft, and origin configuration findings.

**Architecture:** Preserve existing API and audit behavior. Check historical identities and current authorization inside the existing transactions; make draft conflicts actionable without weakening concurrency protection; validate configured frontend origins.

**Tech Stack:** Node.js, Sequelize, MySQL, node:test.

## Checklist

- [x] Test and protect master references under historical names, including snapshots and saved views.
- [x] Address abandoned import drafts without allowing a concurrent import to race master reset.
- [x] Hide import filenames when the actor cannot view import history.
- [x] Revalidate transaction reset authorization within its database transaction.
- [x] Honor and validate CLIENT_ORIGIN consistently in CORS and CSRF.
- [x] Run focused and full tests, lint, available MySQL integration tests, and inspect the final diff.
