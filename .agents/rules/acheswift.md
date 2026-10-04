---
description: Ensure changes to Ache-Swift are propagated to both independent and integrated versions
trigger: model_decision
---

# Ache-Swift Update Rules

When making changes to Ache-Swift (files in `public/ache-swift/`):

1. **Modify the Source:** Always make your changes in the main directory: `public/ache-swift/`.
2. **Propagate Changes:** After making changes, you MUST run `node scripts/build-ache-mirror.mjs` to propagate the changes to the integrated version (`public/ache-swift-his/`). This is necessary so the integrated version reflects your changes immediately during local development. (Note: `public/ache-swift-his/` is git-ignored, so it will be automatically built by CI/CD, but you need it locally to test integration).
