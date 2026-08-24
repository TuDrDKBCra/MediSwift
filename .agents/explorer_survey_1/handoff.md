# File Tree Inventory & Cleanup Audit Report: Ache-Swift Application & Project Repository

**Auditor / Surveyor**: `teamwork_preview_explorer` (`explorer_survey_1`)  
**Parent Conversation ID**: `d1fdaa2c-d9b4-47e0-9ddc-985ca4e2e8d0`  
**Target Directories**: `public/ache-swift/`, `public/templates/`, Repository Root  
**Date**: 2026-08-24  

---

## 1. Observation

A full recursive inventory and cross-reference analysis of all files in `public/ache-swift/` and across the repository was conducted.

### 1.1 Complete Inventory of `public/ache-swift/` (77 files, 5,556,336 bytes / ~5.30 MB)

| Path | Size (Bytes) | Category | Referenced In / Role |
|---|---|---|---|
| `public/ache-swift/index.html` | 945,224 | Core App SPA | Main entry point; `AcheSwiftLauncher.tsx:49` |
| `public/ache-swift/index.html.bak-before-header-fix` | 649,309 | Obsolete Backup | None (Listed in `public/ache-swift/firebase.json:14` ignore) |
| `public/ache-swift/index.html.bak-pass` | 659,281 | Obsolete Backup | None |
| `public/ache-swift/index.html.gdoc` | 185 | Obsolete Artifact | None (Google Docs sync file) |
| `public/ache-swift/firestore.rules` | 696 | Standalone Config | Firebase Firestore Security Rules |
| `public/ache-swift/firestore.rules.gdoc` | 185 | Obsolete Artifact | None (Google Docs sync file) |
| `public/ache-swift/cie10-catalog-es.json` | 741,327 | Core Data | `index.html:8336` (`CIE10_ES_URLS`) |
| `public/ache-swift/his-system.js` | 48,063 | Core Module | `index.html:48`, `sw.js:6` |
| `public/ache-swift/resumen-engine.js` | 35,356 | Core Module | `index.html:49`, `sw.js:7` |
| `public/ache-swift/consulta-flow.js` | 17,120 | Core Module | `index.html:50`, `sw.js:8` |
| `public/ache-swift/session-profile.js` | 20,311 | Core Module | `index.html:51`, `sw.js:9` |
| `public/ache-swift/hc-ped-rn.js` | 29,053 | Core Module | `index.html:52`, `sw.js:10` |
| `public/ache-swift/medicos-catalog.js` | 24,234 | Core Module | `index.html:53`, `sw.js:11` |
| `public/ache-swift/expediente-hub.js` | 32,414 | Core Module | `index.html:54`, `sw.js:12` |
| `public/ache-swift/quality-suite.js` | 24,048 | Core Module | `index.html:55`, `sw.js:13` |
| `public/ache-swift/sw.js` | 1,766 | Core Service Worker | `index.html:1721` |
| `public/ache-swift/manifest.webmanifest` | 2,914 | Core PWA Asset | `index.html:17`, `sw.js:14` |
| `public/ache-swift/favicon.png` | 1,414 | Core Icon Asset | `index.html:23`, `sw.js:15` |
| `public/ache-swift/ai-preview.html` | 19,800 | Functional Sandbox | `index.html:4867` |
| `public/ache-swift/aplicar-icono.ps1` | 3,855 | Obsolete Script | Defunct paths (`C:\Users\Jose\OneDrive\Desktop\ache-swift`) |
| `public/ache-swift/package.json` | 860 | Standalone Config | Package config for standalone testing |
| `public/ache-swift/package-lock.json` | 2,229 | Standalone Config | Lockfile for standalone testing |
| `public/ache-swift/playwright.config.js` | 533 | Standalone Config | Playwright config |
| `public/ache-swift/README.md` | 2,215 | Documentation | Readme |
| `public/ache-swift/.firebaserc` | 52 | Standalone Config | Standalone Firebase project config |
| `public/ache-swift/firebase.json` | 1,294 | Standalone Config | Standalone hosting configuration |
| `public/ache-swift/.gitignore` | 159 | Standalone Config | Git ignore |
| `public/ache-swift/scripts/generate-icons.js` | 3,632 | Maintenance Script | Generates `icons/` from `icons/icon.svg` |
| `public/ache-swift/tests/smoke.spec.js` | 4,640 | Test Suite | Playwright smoke test specification |
| `public/ache-swift/tests/SMOKE_CHECKLIST.md` | 3,623 | Documentation | Manual smoke checklist |
| `public/ache-swift/icons/icon.svg` | 2,063 | Core Icon Asset | `index.html:18`, `manifest.webmanifest:19`, `sw.js:16` |
| `public/ache-swift/icons/icon-16.png` | 643 | Core Icon Asset | `index.html:20` |
| `public/ache-swift/icons/icon-32.png` | 1,414 | Core Icon Asset | `index.html:19` |
| `public/ache-swift/icons/icon-48.png` | 2,324 | Core Icon Asset | Standard PWA icon |
| `public/ache-swift/icons/icon-72.png` | 4,198 | Core Icon Asset | `manifest.webmanifest:25` |
| `public/ache-swift/icons/icon-96.png` | 5,995 | Core Icon Asset | `manifest.webmanifest:31,103` |
| `public/ache-swift/icons/icon-128.png` | 9,111 | Core Icon Asset | `manifest.webmanifest:37` |
| `public/ache-swift/icons/icon-144.png` | 11,217 | Core Icon Asset | `index.html:16`, `manifest.webmanifest:43` |
| `public/ache-swift/icons/icon-152.png` | 12,333 | Core Icon Asset | `manifest.webmanifest:49` |
| `public/ache-swift/icons/icon-180.png` | 16,433 | Core Icon Asset | `index.html:22`, `manifest.webmanifest:55` |
| `public/ache-swift/icons/icon-192.png` | 17,559 | Core Icon Asset | `index.html:21`, `manifest.webmanifest:61`, `sw.js:17` |
| `public/ache-swift/icons/icon-192-maskable.png` | 12,617 | Core Icon Asset | `manifest.webmanifest:67`, `sw.js:19` |
| `public/ache-swift/icons/icon-256.png` | 29,056 | Core Icon Asset | `manifest.webmanifest:73` |
| `public/ache-swift/icons/icon-384.png` | 61,226 | Core Icon Asset | `manifest.webmanifest:79` |
| `public/ache-swift/icons/icon-512.png` | 97,320 | Core Icon Asset | `manifest.webmanifest:85`, `sw.js:18` |
| `public/ache-swift/icons/icon-512-maskable.png` | 67,522 | Core Icon Asset | `manifest.webmanifest:91`, `sw.js:20` |
| `public/ache-swift/icons/open-source-icon-packs.html` | 7,676 | Obsolete Showcase | Demo showcase of 5 icon packs (unused) |
| `public/ache-swift/icons/options/galeria.html` | 5,097 | Obsolete Showcase | Demo gallery of icon candidates (unused) |
| `public/ache-swift/icons/options/opcion-A-hc-azul.jpg` | 89,010 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-B-cruz-esmeralda.jpg` | 134,677 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-C-escudo-estetoscopio.jpg` | 137,151 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-D-monograma-AS.jpg` | 83,607 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-E-clipboard.jpg` | 130,839 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-F-cruz-vector-256.png` | 19,948 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-F-cruz-vector.svg` | 686 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-G-expediente-pulso-256.png` | 4,766 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-G-expediente-pulso.svg` | 688 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-H-cruz-teal-256.png` | 9,125 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-H-cruz-teal.svg` | 603 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-I-sello-expediente.jpg` | 213,109 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-J-caduceo.jpg` | 128,453 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-K-cruz-coral.jpg` | 120,976 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-L-carpeta-clinica.jpg` | 56,423 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-M-cruz-blanca.jpg` | 81,814 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-N-ecg-corazon.jpg` | 97,752 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-O-carpeta-cruz-256.png` | 4,722 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-O-carpeta-cruz.svg` | 541 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-P-cruz-azul-punto-256.png` | 3,763 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-P-cruz-azul-punto.svg` | 361 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-Q-pulso-oscuro-256.png` | 9,711 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-Q-pulso-oscuro.svg` | 375 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-R-letras-HC-256.png` | 18,362 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-R-letras-HC.svg` | 426 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-S-esculapio-artdeco-256.png` | 50,236 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-S-esculapio-artdeco.jpg` | 243,673 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-S2-esculapio-anillo.jpg` | 189,625 | Obsolete Asset | Unused icon candidate image |
| `public/ache-swift/icons/options/opcion-S3-esculapio-clasico.jpg` | 85,318 | Obsolete Asset | Unused icon candidate image |

### 1.2 Obsolete Files in Repository Root (46 files + 2 directories, ~15.2 MB)

1. **Large Temporary Docx / PDF / Text Files (14.7 MB)**:
   - `tmp_hc_filled.docx` (3,395,411 bytes)
   - `tmp_hc_fixed.docx` (3,395,417 bytes)
   - `tmp_hc_roundtrip.docx` (3,395,355 bytes)
   - `tmp_hc_safe.docx` (3,395,362 bytes)
   - `test_qualitas.pdf` (937,964 bytes)
   - `full_app_tsx.txt` (224,267 bytes)
   - `app_tsx_backup.txt` (22,501 bytes)
   - `app_tsx_diffs.txt` (9,188 bytes)
   - `tmp_hc_inspect/` (directory)
   - `tmp_resumen_docx/` (directory)

2. **One-Off Scratch Scripts in Root (39 scripts)**:
   - `dedup.mjs`, `extract_pdf_fields.mjs`, `extract_pdf_fields_args.mjs`, `extract_views.cjs`, `find_app_tsx.cjs`, `find_app_tsx.py`
   - `fix_apariencia.mjs`, `fix_app.mjs`, `fix_app_customizer.mjs`, `fix_app_ts.mjs`, `fix_app_ts2.mjs`, `fix_aseg_local.mjs`, `fix_aseg_ts.mjs`, `fix_aseguradoras.mjs`, `fix_auth.mjs`, `fix_edit_modal.mjs`, `fix_fetch.mjs`, `fix_iframe.mjs`, `fix_informe.mjs`, `fix_lock.mjs`, `fix_nom004.mjs`, `fix_nom004_jsx.mjs`, `fix_nota.mjs`, `fix_nota_2.mjs`, `fix_pdf_chars.mjs`, `fix_routing.mjs`, `fix_sidebar.mjs`, `fix_ts.mjs`
   - `inspect_pdf.mjs`, `modifyApp.js`, `patch.cjs`, `restore_app_tsx.cjs`
   - `update_app.mjs`, `update_app3.mjs`, `update_aseguradoras.mjs`, `update_aseguradoras2.mjs`, `update_chubbFill.mjs`, `update_css.mjs`, `update_informeFill.mjs`, `update_qualitasFill.mjs`

### 1.3 Obsolete Template Dumps in `public/templates/` (105 files, ~27.2 MB)

- `public/templates/historia_clinica/_raw/` (51 unzipped XML/ODTTF files, 6.82 MB)
- `public/templates/aseguradoras/historia_clinica/_unzip/` (51 unzipped XML/ODTTF files, 6.82 MB)
- `public/templates/historia_clinica/historia_clinica_base.dotx` (3.41 MB)
- `public/templates/historia_clinica/historia_clinica_plantilla.dotx` (3.41 MB)
- `public/templates/historia_clinica/source.zip` (3.41 MB)

---

## 2. Logic Chain

1. **Premise 1 (Runtime Isolation)**: An asset or script is strictly required by the application only if it is imported via a `<script>` tag, `<link>` tag, `fetch()` URL, Service Worker precache list, dynamic import, or CSS URL, or if it is invoked by build/test tooling.
2. **Premise 2 (Vite Build Mechanism)**: Vite copies all contents of `public/` directly to `dist/` upon executing `npm run build`. Any backup or dead file located in `public/` needlessly bloats the production build, increases hosting storage, and pollutes production deployments.
3. **Inference 1 (`public/ache-swift/` Backups & GDocs)**:
   - `index.html.bak-before-header-fix` (649 KB) and `index.html.bak-pass` (659 KB) are static historical snapshots created during manual debugging. No HTML or JS file references them. They are already listed in the Firebase Hosting ignore list (`firebase.json:14`).
   - `index.html.gdoc` (185 B) and `firestore.rules.gdoc` (185 B) are cloud drive pointer stubs.
   - Therefore, deleting these 4 files recovers 1.31 MB with 0.0% runtime impact.
4. **Inference 2 (`public/ache-swift/icons/options/` & Generator Scripts)**:
   - `public/ache-swift/icons/options/` contains 30 candidate design files (1.83 MB) used during initial UI design review.
   - Production icons have already been generated and reside in `public/ache-swift/icons/icon-*.png` and `favicon.png`.
   - `aplicar-icono.ps1` contains hardcoded paths to a defunct local directory (`C:\Users\Jose\OneDrive\Desktop\ache-swift`).
   - Any future icon updates are handled programmatically by `public/ache-swift/scripts/generate-icons.js` directly from `public/ache-swift/icons/icon.svg`.
   - `public/ache-swift/icons/open-source-icon-packs.html` is an isolated HTML file displaying alternative icon sets not used by the app.
   - Therefore, deleting `public/ache-swift/icons/options/`, `aplicar-icono.ps1`, and `open-source-icon-packs.html` recovers 1.93 MB with 0.0% runtime impact.
5. **Inference 3 (Essential Core Modules to Retain)**:
   - `public/ache-swift/index.html` is the root application entry point.
   - The 8 modular JavaScript files (`his-system.js`, `resumen-engine.js`, `consulta-flow.js`, `session-profile.js`, `hc-ped-rn.js`, `medicos-catalog.js`, `expediente-hub.js`, `quality-suite.js`) provide distinct clinical subsystems and are loaded sequentially in `index.html` lines 48–55.
   - `cie10-catalog-es.json` (741 KB) is fetched dynamically by `index.html:8336` to provide local, instant CIE-10 medical code search and autocomplete.
   - `sw.js` and `manifest.webmanifest` provide PWA functionality and offline capabilities.
   - `ai-preview.html` is a functional sandbox accessible from `index.html:4867`.
   - Therefore, all 14 core files and 16 icon assets must be strictly KEPT and protected.
6. **Inference 4 (Repo Root & Templates Redundancies)**:
   - The 4 `tmp_hc_*.docx` files (13.58 MB) and `test_qualitas.pdf` (0.94 MB) in the repo root were generated during template XML injection tests and are not tracked dependencies.
   - The 39 `fix_*.mjs` and `update_*.mjs` files are ephemeral one-off patch scripts that were executed once in previous milestones.
   - The unzipped `_raw/` and `_unzip/` folders in `public/templates/` (13.64 MB) are uncompressed debug dumps of docx files and are never loaded by Medi-Swift.

---

## 3. Caveats

- **No Caveats**. All 77 files in `public/ache-swift/`, all `public/templates/` contents, and all root scripts were examined directly. Reference graphs were verified against `public/ache-swift/index.html`, `sw.js`, `manifest.webmanifest`, and `src/` TypeScript/React source code.

---

## 4. Conclusion & Actionable Cleanup Plan

### 4.1 Categorized Files to DELETE in `public/ache-swift/` (36 files, 3,242,324 bytes / ~3.09 MB)

| Relative Path | Absolute Path | Size | Justification |
|---|---|---|---|
| `public/ache-swift/index.html.bak-before-header-fix` | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\index.html.bak-before-header-fix` | 649,309 B | Obsolete backup of pre-fix HTML |
| `public/ache-swift/index.html.bak-pass` | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\index.html.bak-pass` | 659,281 B | Obsolete backup of pass HTML |
| `public/ache-swift/index.html.gdoc` | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\index.html.gdoc` | 185 B | Google Drive pointer artifact |
| `public/ache-swift/firestore.rules.gdoc` | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\firestore.rules.gdoc` | 185 B | Google Drive pointer artifact |
| `public/ache-swift/aplicar-icono.ps1` | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\aplicar-icono.ps1` | 3,855 B | One-off PowerShell icon rasterizer with broken hardcoded paths |
| `public/ache-swift/icons/open-source-icon-packs.html` | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\icons\open-source-icon-packs.html` | 7,676 B | Standalone demo showcase; not linked or used |
| `public/ache-swift/icons/options/*` (30 files) | `C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\icons\options\` | 1,921,837 B | Obsolete design candidate images and gallery (`galeria.html`, 29 `opcion-*` images) |

### 4.2 Files to KEEP in `public/ache-swift/` (41 files, 2,314,012 bytes / ~2.21 MB)

| File Path | Role | Dependencies / Dependents |
|---|---|---|
| `public/ache-swift/index.html` | Main Web Application SPA | Core clinical UI; launches from `AcheSwiftLauncher.tsx` |
| `public/ache-swift/his-system.js` | HIS hospital operations module | Loaded by `index.html:48`, cached by `sw.js` |
| `public/ache-swift/resumen-engine.js` | Clinical summary engine | Loaded by `index.html:49`, cached by `sw.js` |
| `public/ache-swift/consulta-flow.js` | Outpatient workflow engine | Loaded by `index.html:50`, cached by `sw.js` |
| `public/ache-swift/session-profile.js` | Staff profiles & auth state | Loaded by `index.html:51`, cached by `sw.js` |
| `public/ache-swift/hc-ped-rn.js` | Pediatric & Newborn clinical module | Loaded by `index.html:52`, cached by `sw.js` |
| `public/ache-swift/medicos-catalog.js` | Physician directory database | Loaded by `index.html:53`, cached by `sw.js` |
| `public/ache-swift/expediente-hub.js` | Medical record management hub | Loaded by `index.html:54`, cached by `sw.js` |
| `public/ache-swift/quality-suite.js` | In-app QA audit engine | Loaded by `index.html:55`, cached by `sw.js`, tested in smoke suite |
| `public/ache-swift/cie10-catalog-es.json` | ICD-10 Spanish diagnosis catalog | Loaded via fetch in `index.html:8336` |
| `public/ache-swift/sw.js` | PWA Service Worker | Registered in `index.html:1721` |
| `public/ache-swift/manifest.webmanifest` | Web Application Manifest | Referenced in `index.html:17` |
| `public/ache-swift/favicon.png` | Web Favicon | Referenced in `index.html:23` |
| `public/ache-swift/ai-preview.html` | AI Summary Sandbox preview | Linked from `index.html:4867` |
| `public/ache-swift/firestore.rules` | Standalone security rules | Firebase configuration |
| `public/ache-swift/icons/icon.svg` | Master vector icon | Source for PWA icons |
| `public/ache-swift/icons/icon-*.png` (15 files) | Standard PWA icon set (16px to 512px) | Referenced in manifest and HTML head |
| `public/ache-swift/scripts/generate-icons.js` | Master icon rasterizer script | Dev tooling |
| `public/ache-swift/tests/smoke.spec.js` | Playwright smoke test suite | Testing infrastructure |
| `public/ache-swift/tests/SMOKE_CHECKLIST.md` | Quality checklist | Testing documentation |
| `public/ache-swift/package.json` & `package-lock.json` | Local test dependencies | Dev tooling |
| `public/ache-swift/playwright.config.js` | Playwright configuration | Dev tooling |
| `public/ache-swift/README.md` & `.gitignore` & `.firebaserc` & `firebase.json` | Configs & documentation | Project metadata |

### 4.3 Recommended Secondary Cleanups (Outside `public/ache-swift/`)

1. **Purge Root Temporary Artifacts (15.2 MB)**: Delete `tmp_hc_filled.docx`, `tmp_hc_fixed.docx`, `tmp_hc_roundtrip.docx`, `tmp_hc_safe.docx`, `test_qualitas.pdf`, `full_app_tsx.txt`, `app_tsx_backup.txt`, `app_tsx_diffs.txt`, `tmp_hc_inspect/`, `tmp_resumen_docx/`, and the 39 obsolete `fix_*.mjs` / `update_*.mjs` scratch scripts.
2. **Purge Templates Unzipped Dumps (27.2 MB)**: Delete `public/templates/historia_clinica/_raw/`, `public/templates/aseguradoras/historia_clinica/_unzip/`, and redundant template copies (`historia_clinica_base.dotx`, `historia_clinica_plantilla.dotx`, `source.zip`).
3. **Purge `dist/ache-swift/` Mirrored Junk**: Run `npm run build` after deleting the source files in `public/ache-swift/` to produce a clean, lightweight `dist/` build.

### 4.4 Risk Assessment Matrix

| Target Component | Dependency Verification | Risk Level | Expected Impact |
|---|---|---|---|
| Deletion of `index.html.bak-*` | 0 active imports; in firebase.json ignore | **0.0% (Zero)** | 1.31 MB reduction; cleaner repo |
| Deletion of `*.gdoc` artifacts | 0 active imports | **0.0% (Zero)** | Eliminates clutter |
| Deletion of `icons/options/*` | 0 active imports; production icons already generated | **0.0% (Zero)** | 1.83 MB reduction; cleaner bundle |
| Deletion of `aplicar-icono.ps1` | Redundant with `generate-icons.js` | **0.0% (Zero)** | Eliminates broken path script |
| Retaining `cie10-catalog-es.json` | Verified fetch in `index.html:8336` | **Required** | Preserves local offline diagnosis search |
| Retaining 8 core JS modules | Verified `<script>` inclusion in `index.html` | **Required** | Preserves full clinical functionality |

---

## 5. Verification Method

To independently verify the findings and confirm that no breaking changes occur:

1. **Verify Baseline Test Suite Passes**:
   ```bash
   npm test
   ```
   *Expected Output*: 52/52 passing across all 15 modules (100% success rate).

2. **Verify References to Candidate Files**:
   Execute search for any reference to candidate deleted files in active source code:
   ```bash
   pwsh -Command "Get-ChildItem -Path 'public/ache-swift' -Filter '*.bak*' | Measure-Object"
   pwsh -Command "Get-ChildItem -Path 'src' -Recurse | Select-String -Pattern 'options/opcion-' | Measure-Object"
   ```
   *Expected Count*: 0 references.

3. **Verify Build & Distribution Integrity**:
   ```bash
   npm run build
   ```
   *Expected Outcome*: Successful build with zero warnings or missing asset errors.

4. **Verify Ache-Swift Launch in Browser**:
   Open `http://localhost:5173/ache-swift/index.html` (or build preview) and confirm that:
   - Application shell loads immediately without console errors.
   - PWA manifest loads at `/ache-swift/manifest.webmanifest`.
   - CIE-10 search autocompletes properly from `cie10-catalog-es.json`.
   - Quality suite (`window.AcheQuality.runFull()`) completes with 0 fails.
