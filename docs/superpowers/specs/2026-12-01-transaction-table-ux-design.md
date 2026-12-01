# Transaction Table UX Design

## Intent

Make the transaction list easier to scan and keep its controls available during long reviews. The user approved an Odoo-inspired, compact table and the expanded/collapsed header sketch.

## Goals and boundaries

- Expanded header: collapse control, title, and result count at left; date order, help, and create action at right; global search on a full-width line below.
- Compact header: put title, a smaller search field, and the table actions on one horizontal line. Collapse only compresses the toolbar; table headings and rows remain visible.
- Keep the toolbar and AG Grid column headings sticky directly below the workspace navbar (68 px desktop, 60 px narrow screens).
- Use compact, readable rows with high-contrast text and restrained Odoo-like horizontal separators.
- Truncate long cell content with an ellipsis. Double-clicking a truncated text cell expands it in place, wraps the full text, and increases row height. Double-click or Enter on the same focused cell collapses it. Keep at most one expanded cell at a time.
- Preserve search and filter contracts, columns, row actions, permissions, insertion controls, opening-balance styling, and existing data behavior. No backend changes or new dependencies.

## Approaches

- **Selected: sticky existing headings and inline row expansion.** Keep the current page scroll and AG Grid; make its toolbar and column header sticky, and adjust only the row containing the expanded cell. This matches the sketch and preserves table context.
- **Fixed duplicate header and detail popover.** This would require synchronizing a second header with resized/reordered columns and would move expanded text away from its row, so it does not fit the requested interaction.

## Visual direction

- Palette: paper `#FFFFFF`, ink `#17211C`, body ink `#26382F`, header ink `#34473B`, sage header `#E7ECE8`, and row divider `#D9E0DA`. Keep KOP green for active controls and primary actions.
- Typography: Manrope throughout the table. Use 13 px body text and 12 px bold column headings; avoid faded text and tiny labels.
- Layout: 52 px default row height, 46 px column headings, one-pixel horizontal separators, clear hover state, and ellipsis for clipped values. Preserve horizontal scrolling for the wide grid.
- Principles: readable at a glance, compact without squeezing text, flat working surface, no decorative stripes or added columns.

## Implementation calls

Use CSS sticky positioning with measured toolbar height so the grid header follows either expanded or compact toolbar below the current navbar height. Use AG Grid's row-height API for the single expanded row. Keep keyboard access by supporting Enter on a focused grid cell.
