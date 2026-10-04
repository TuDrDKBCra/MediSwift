---
description: Ensure feature parity between MediSwift and Ache-Swift requiring explicit user authorization for Ache-Swift changes
trigger: model_decision
---

# MediSwift to Ache-Swift Feature Sync Rule

When introducing new features or changing the core functionality in MediSwift:

1. **Parity Requirement:** You must consider whether this new feature or functional change should also be implemented in the independent Ache-Swift application.
2. **Mandatory User Authorization:** **DO NOT** make changes to Ache-Swift automatically. You MUST first ask the user for explicit authorization.
3. **Propose the Change:** Present the exact changes you propose to make in Ache-Swift and explain the benefits and drawbacks of porting the feature. Wait for the user to confirm if it is convenient or not to apply the changes to Ache-Swift before proceeding.
