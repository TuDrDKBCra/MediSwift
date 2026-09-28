# Dispatch for explorer_insurance_engine
Working directory: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_insurance_engine


## 2026-09-28T08:19:13Z
You are explorer_insurance_engine.
Your working directory is: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_insurance_engine

MANDATORY FIRST STEP: Read the original user request at:
c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\ORIGINAL_REQUEST.md
Also read project rules at:
c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\GEMINI.md

Your role is Firebase & Insurance Engine Explorer.
Your goal is to investigate MediSwift's Firebase integration and design the dynamic insurance mapping engine:
1. Survey MediSwift's Firebase setup (firebase.ts, firestore collections, services, hooks, security rules, and audit trail hooks).
2. Check existing format creators or clinical format management in MediSwift (e.g., in src/services, src/components, or any skills like crear-formato-clinico).
3. Design the Firestore schema and TypeScript interfaces for the "Formatos de Informes Médicos de Aseguradoras" (e.g., format id, insurer name, template name, version, field definitions, source field mappings to Historia Clínica fields).
4. Design the smart suggestion heuristic (how the system suggests mapping source Historia Clínica fields to destination insurance report fields based on label/keyword similarities).
5. Outline the UI/UX architecture for the insurer format builder/editor and the generation/preview of filled insurance reports.
6. Verify compliance with GEMINI.md (audit trail, soft delete, NOM-004/024).

Record your findings, schemas, and design proposals in analysis.md and provide a comprehensive handoff.md in your working directory. Keep progress.md updated.
When finished, send a message to orchestrator_2 (parent).
