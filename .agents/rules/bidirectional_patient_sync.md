---
description: Ensure bidirectional synchronization of patients and clinical histories between MediSwift and Ache-Swift
trigger: model_decision
---

# Bidirectional Patient and Clinical History Synchronization Rule

1. **Absolute Parity:** Any new patient added in either MediSwift or Ache-Swift MUST appear in the other application with the exact same data.
2. **Clinical History Synchronization:** The clinical history (Historia Clínica) of the patient must be completely mirrored and available in both applications. Changes or creations in one must seamlessly reflect in the other.
3. **Data Integrity:** When developing features related to patient admission, registration, or clinical notes, ensure the synchronization logic (Firestore triggers, listeners, or adapters like `acheSwiftSyncService.ts`) maintains this 1:1 bidirectional mirroring without data loss.
