# E2E Test Infra: AcheSwift Iframe Integration

## Test Philosophy
- Opaque-box, requirement-driven derived directly from `ORIGINAL_REQUEST.md`.
- Acceptance criteria verified through automated checks:
  1. Single scrollbar enforcement (no double scrollbars).
  2. Complete elimination of redundant UI (no duplicate headers, navbars, or rails).
  3. Fluid 100% width and responsiveness across mobile/tablet/desktop.
  4. Type safety and build stability (`tsc -b`, `npm run build`).

## Feature Inventory Mapping
| # | Feature | Requirement | Tier 1 (Functional) | Tier 2 (Boundary) | Tier 3 (Cross-Interaction) |
|---|---------|-------------|:-------------------:|:-----------------:|:--------------------------:|
| 1 | Embed Query Param | R1 | 5 | 5 | ✓ |
| 2 | Redundancy Suppression | R2 | 5 | 5 | ✓ |
| 3 | Dead Space Elimination | R2 | 5 | 5 | ✓ |
| 4 | Seamless Auto-Height | R1, R2 | 5 | 5 | ✓ |
| 5 | Single Scrollbar | AC1 | 5 | 5 | ✓ |
| 6 | Theme Blending | R1 | 5 | 5 | ✓ |
| 7 | Section Nav Rail | R1 | 5 | 5 | ✓ |
| 8 | Responsive Fluidity | R2, AC3 | 5 | 5 | ✓ |
| 9 | Build & TypeScript | AC4 | 5 | 5 | ✓ |

## Test Architecture
- Test script: `scripts/test-e2e-iframe-integration.mjs`
- Runner invocation: `node scripts/test-e2e-iframe-integration.mjs`
- Exit code: 0 on success, non-zero on failure.
