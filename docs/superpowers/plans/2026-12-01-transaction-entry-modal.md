# Modal Tambah Transaksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the transaction entry modal calmer and easier to scan while keeping all transaction data and behavior visible.

**Architecture:** Keep the existing `ExplorerManualEntry` component and its local stylesheet. Change only presentational copy, field order, report-period display in insertion mode, and the row-removal affordance; leave validation, review, permission, and API flows intact.

**Tech Stack:** React 19, Bootstrap 5, feature-local CSS, existing Node test/lint/build scripts.

**Spec:** `docs/superpowers/specs/2026-12-01-transaction-entry-modal-design.md`

## Global Constraints

- Keep all 13 transaction fields visible; do not hide data in a collapsed section.
- Keep validation, review-before-save, permissions, API payload fields, insertion context, and accessibility behavior intact.
- Use the existing KOP palette, Manrope, and Bootstrap controls. Group fields into transaction details, amounts, and supporting data; highlight amounts with a restrained sage surface.
- Use three columns for desktop transaction details, two for supporting data, and one column on mobile. Keep the form body scrollable above a persistent action bar.
- Keep all actions keyboard accessible.

## Review Focus

- In insertion mode, the displayed report period matches the insertion context and is not presented as disabled form controls; verify in the browser fixture.
- In manual mode, year and month remain editable; verify they still update the report period.
- With one row, the unavailable remove action is absent; after adding a second row, each row can be removed while at least one remains.
- Validation/review errors and the insertion date remain functional; verify the insertion fixture opens the expected date and validation controls.
- At a narrow viewport, every field and footer action remains reachable without horizontal page overflow.

---

### Task 1: Simplify the transaction entry modal

**Files:**
- Modify: `client/src/features/explorer/components/ExplorerManualEntry.jsx`
- Modify: `client/src/features/explorer/components/ExplorerManualEntry.css`
- Create: `client/tests/manualEntry.browser.html`
- Create: `client/tests/manualEntry.browser.jsx`
- Verify: `client/tests/*.test.js` and the real-component browser fixture

**Interfaces:**
- Consumes: existing `defaultYear`, `defaultMonth`, `insertionContext`, `rows`, `onValidate`, and `onSave` props/state.
- Produces: the same row payload and validation/save behavior with a less noisy form layout.

- [x] **Step 1: Add and run a real-component browser regression fixture**

Create a browser page that renders `ExplorerManualEntry` inside a real React Query provider with literal insertion context. Run checks for all field labels/order, the concise hint, compact insertion period, date default, single-row delete visibility, add/remove row behavior, and editable manual period controls. Run it against the current component and confirm the expected assertions fail before changing production code.

- [x] **Step 2: Simplify the modal markup in `ExplorerManualEntry.jsx`**

Keep each field's name, label, type, and payload key unchanged. Display fields in this order: Tanggal, Periode, Divisi, PIC, Kode akun, Nama akun, Keterangan, Debet, Kredit, Referensi, Saldo Excel, Departemen, Asal KOP. Replace the long hint with: `PIC dan Saldo Excel opsional. Master baru ikut tersimpan saat transaksi disimpan.` In insertion mode, show the locked report period as compact text; keep editable year/month controls in manual mode. Render the remove-row action only when more than one row exists.

- [x] **Step 3: Refine local modal CSS**

Align report-period controls with the title, group transaction details into a three-column desktop grid, keep supporting fields paired, and mark the amount section with a sage surface. Separate the scrollable form body from the persistent footer. Preserve the full-width Keterangan field and collapse to one column on mobile.

- [x] **Step 4: Re-run the browser fixture and inspect the available layout**

All browser assertions passed, Escape closed the modal, the desktop view was inspected in the live app, and a 390px mobile viewport had no horizontal overflow. Scrolling reached the final fields while the action bar remained in view. No transaction was saved.

- [x] **Step 5: Run frontend checks**

Run from `client/`:

```powershell
npm run test
npm run lint
npm run build -- --configLoader runner
```

Expected: all existing tests pass, lint exits successfully, and the production build succeeds.

- [x] **Step 6: Review the final diff**

Run `git diff --check` and inspect that only the modal implementation, its design/plan docs, and the previously uncommitted hover-delay change are present.
