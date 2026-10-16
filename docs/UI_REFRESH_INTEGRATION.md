# KOP Explorer UI refresh integration

## Scope

This refresh updates the login experience, authenticated workspace shell, command bar, filters, financial summary, transaction table, and Excel Inspector. Application permissions, API calls, data contracts, and database behavior remain unchanged.

## Preferred integration

From the repository root, apply the supplied patch and install the existing lockfile:

```bash
git apply KOP_EXPLORER_UI_REFRESH.patch
npm install
```

Then verify the frontend:

```bash
npm run lint -w client
npm test -w client
npm run build -w client
```

## Manual fallback

The ZIP contains only files added or changed by this refresh. Copy it over the repository root while preserving its folder structure. For every existing file in the ZIP, replace the complete repository file with the ZIP version. This provides the full JSX parent sections and complete CSS files without partial copy and paste.

New files that must be present:

- `DESIGN.md`
- `client/src/features/home/ExplorerCommandBar.jsx`
- `client/src/features/home/ExplorerCommandBar.css`
- `docs/UI_REFRESH_INTEGRATION.md`

The command bar is rendered directly after `kop-topbar` in `ExplorerHome.jsx`. The Excel Inspector keeps the same parent conditional in `ExplorerHome.jsx`, so no routing or backend changes are required.
