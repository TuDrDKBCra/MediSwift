# Dispatch - Explorer Survey Print & NOM-004

## Objective
Investigate all clinical print generators, formats, LetterSheetCanvas styling, and NOM-004/NOM-024 compliance across:
1. `c:\Users\Jose\OneDrive\Desktop\ache-swift\`
2. `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\`

## Tasks
1. Identify all print generation files:
   - `printAcheSwiftHc.ts`
   - `printAcheSwiftEvol.ts`
   - `printAcheSwiftHcPed.ts`
   - `printAcheSwiftHcRn.ts`
   - `printAcheSwiftInterconsulta.ts`
   - Any others in both projects.
2. Inspect print layouts & styling:
   - LetterSheetCanvas styling, `@media print` CSS rules, letter physical dimensions.
   - Page breaking (avoiding table cutting, orphan headers, misaligned page breaks).
   - Institutional header: Zero-Box policy (no artificial white boxes around logos).
   - Doctor credentials block: Name, Cédula Profesional, CLUES, signature line.
   - NOM-004 audit trail and timestamp.
3. Check browser native print dialog vs PDF export behavior.
4. Scan for button emojis across clinical print and preview components (Zero-Emoji Policy: must use vector icons like Lucide, no unicode emojis in buttons).
5. Provide a detailed survey report with exact file paths, line numbers, CSS rules, and gaps.

## Output
Write your findings to `survey_report.md` and complete your `handoff.md` in this directory.


## 2026-10-28T11:07:58Z
You are explorer_survey_print_nom004.
Your working directory is: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_print_nom004
Read your dispatch instructions in: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_print_nom004\DISPATCH.md
Also read ORIGINAL_REQUEST.md in: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\ORIGINAL_REQUEST.md (especially section ## 2026-10-28T11:02:11Z)
and project rules in c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\GEMINI.md and AGENTS.md.

Investigate clinical print engines and NOM-004/NOM-024 compliance:
1. Examine print generators: printAcheSwiftHc.ts, printAcheSwiftEvol.ts, printAcheSwiftHcPed.ts, printAcheSwiftHcRn.ts, printAcheSwiftInterconsulta.ts, etc., in both ache-swift and MedicaCiudad.
2. Inspect LetterSheetCanvas styling, @media print CSS rules, page breaking, Zero-Box institutional headers, doctor signature/cédula/CLUES/audit trail.
3. Check browser print vs PDF export behavior.
4. Scan for button emojis across clinical views and print previews (enforce Zero-Emoji policy, requiring Lucide SVG icons).
Write your detailed report to survey_report.md and complete your handoff.md in your working directory.
Communicate completion back to orchestrator_4 (conversation ID 73746b7e-366f-427b-964a-d0bf4ac2c304) using send_message.
