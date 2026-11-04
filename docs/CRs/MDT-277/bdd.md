# Native stop acceptance

- graceful_native_stop covers BR-1..BR-4: given compiled native consumers with admitted delayed work, when SIGTERM or SIGINT (including repeated signals) arrives, then admitted mutations and responses settle before clean exit, late dispatch is denied, owned streams close and unrelated processes survive.
- deadline_failure covers BR-4: given admitted work exceeding the configured stop deadline, when stopping begins, then exit is nonzero and recovery-required is explicit; clean success is not reported.
