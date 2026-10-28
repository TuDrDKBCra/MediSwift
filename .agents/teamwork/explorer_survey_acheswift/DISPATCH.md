# Dispatch - Explorer Survey AcheSwift

## Objective
Investigate the authoritative source of truth for the AcheSwift clinical suite in:
1. Maestro: `c:\Users\Jose\OneDrive\Desktop\ache-swift\`
2. Replica: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`

## Tasks
1. Map all clinical formats:
   - Historia Clínica General
   - Historia Clínica Pediátrica
   - Recién Nacido
   - Notas de Evolución
   - Notas de Interconsulta
2. Analyze UX, state management, auto-save with Firestore, and clinical calculations:
   - Vital signs calculations (BMI, BP, etc.)
   - Pediatric percentiles and anthropometrics
   - Textarea auto-expansion and reactivity
3. Examine medical catalogs:
   - CIE-10 & CIE-11 (WHO) search and autocomplete
   - Vademecum / medication catalogs
4. Compare master vs replica and identify gaps or discrepancies.
5. Provide a detailed survey report with exact file paths, component names, and actionable findings.

## Output
Write your findings to `survey_report.md` and complete your `handoff.md` in this directory.


## 2026-10-28T11:07:58Z
You are explorer_survey_acheswift.
Your working directory is: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift
Read your dispatch instructions in: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift\DISPATCH.md
Also read ORIGINAL_REQUEST.md in: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\ORIGINAL_REQUEST.md (especially section ## 2026-10-28T11:02:11Z)
and project rules in c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\GEMINI.md and AGENTS.md.

Investigate the authoritative source of truth for AcheSwift:
1. Master: c:\Users\Jose\OneDrive\Desktop\ache-swift\
2. Replica: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\

Map all clinical formats (Historia General, Pediatría, Recién Nacido, Evolución, Interconsulta), UX/auto-save/calculations (BMI, BP, percentiles), medical catalogs (CIE-10/11 autocomplete, vademecum), and discrepancies between master and replica.
Write your detailed report to survey_report.md and complete your handoff.md in your working directory.
Communicate completion back to orchestrator_4 (conversation ID 73746b7e-366f-427b-964a-d0bf4ac2c304) using send_message.
