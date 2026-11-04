# MDT-273 managed update recovery proof

## Current decision

Completion is in progress against the repaired runtime `6421bc56`. The [initial No-Go investigation](initial-poc.md) remains the historical baseline; its admitted-work blocker is implemented and independently verified in [MDT-277](../MDT-277-drain-native-runtime-shutdown.md). This is not yet a positive updater verdict.

## Completion experiment

The [managed architecture](managed-architecture.md) defines a disposable macOS arm64 launchd installation, exact staging, actual component verification and the full failure/recovery matrix. Launchd restart/child cleanup and bounded real disk exhaustion prerequisites have passed. Coordinated activation, replay and compatibility recovery still require executed evidence before closure.
