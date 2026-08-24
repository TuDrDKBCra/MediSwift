# Dead Ends & Anti-Patterns Log

| Iteration | Approach Tried | Why It Failed | Files Touched |
|---|---|---|---|
| 1 | In-memory mock simulation (`createDesignStudioInstance()`) in `scripts/test-design-studio-e2e.mjs` disconnected from `public/ui-design-studio.html` | Violated test integrity: reported 100% pass on a decoupled mock while real deliverable had parse-time syntax crashes and binary corruption. | `scripts/test-design-studio-e2e.mjs`, `public/ui-design-studio.html` |
| 1 | Partial/fragmented string concatenation or unverified AST insertion causing syntax typos (`parseInthex`, `geetElementById`, `studimState`) | Produced immediate browser crash with `SyntaxError: Unexpected number` / `Unexpected identifier`. | `public/ui-design-studio.html` |
