# Master Orchestration Plan: Medi-Swift UI/UX & Standalone UI Design Studio

## 1. Project Goal
Deliver an enterprise-grade, WCAG 2.2 touch-target compliant UI/UX overhaul for Medi-Swift and build a standalone, interactive, multi-device UI Design Studio application (`public/ui-design-studio.html`) featuring 5 curated UI design systems, real-time customizer, device simulator, hospital sandbox components, and one-click theme exporter, verified by automated test suites and deployed to Firebase Hosting.

## 2. Orchestration Architecture
- **Pattern**: Dual Track (Implementation Track + E2E Testing Track)
- **Rules**:
  - Dispatch-only orchestrator (no direct code edits or command runs by orchestrator).
  - All investigation by Explorers / Spec Miners.
  - All implementation by Workers with strict anti-cheating warning and write boundary ownership.
  - High-rigor review: 2 Reviewers, 2 Challengers, 1 Forensic Auditor per milestone gate.
  - Hard audit veto on integrity violations.

## 3. Milestones Breakdown
1. **Phase 0: Survey & Specification Extraction**
   - Explorer 1: Survey existing codebase, structure, styles (Tailwind, Vite, React, components, tests).
   - Explorer 2 / Spec Miner 1: Extract UI design system specifications (Material 3, Shadcn/Radix, Apple Health HIG, High-Contrast Clinical Dark, Nordic Slate) and live customizer parameters.
   - Explorer 3 / Spec Miner 2: Extract responsive touch-target audit requirements (WCAG 2.2 >= 44x44px), device frame specs, test runner & Firebase deployment setup.
2. **Phase 0.5: Synthesis & Project Spec**
   - Synthesize survey findings into `PROJECT.md` and `TEST_INFRA.md`.
3. **E2E Testing Track**
   - E2E Test Writer / Sub-orchestrator creates comprehensive test suite across Tiers 1-4.
   - Emits `TEST_READY.md`.
4. **Implementation Track**
   - **M1: Responsive Optimization & WCAG 2.2 Hit Targets in Core Medi-Swift App**
   - **M2: UI Design Studio Core Framework & 5 Curated Design System Templates**
   - **M3: Simulator, Live Component Sandbox, Interactive Customizer & Exporter**
   - **M4 (Final Milestone): 100% E2E Pass + Tier 5 Adversarial Coverage Hardening & Firebase Deployment**
5. **Final Review & Report to Sentinel**
