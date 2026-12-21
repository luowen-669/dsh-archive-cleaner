## Summary

<!-- What user-visible problem does this solve? Keep it focused. -->

## Type

- [ ] Bug fix
- [ ] Feature
- [ ] Documentation / community
- [ ] DSH compatibility

## Deletion-safety review

<!-- Complete when touching cleaner.js, Host routes, tool validation, or Client result states. -->

- [ ] Only archived, validated IDs can reach destructive operations.
- [ ] Running agents and untracked legacy residents remain protected.
- [ ] Shared attachments remain; ambiguous attachment state skips GC.
- [ ] Partial failure, warning, skip, and unknown-outcome paths are reported truthfully.
- [ ] New reason/warning codes exist in both zh and en dictionaries and have tests.
- [ ] No real session data, personal paths, credentials, or unredacted screenshots are included.

## Verification

<!-- Commands you ran and their results. Note anything only statically checked. -->

- [ ] `npm run check` passes locally (or CI proves it).
- [ ] Added or updated regression tests for every behavior change.
- [ ] Updated [CHANGELOG.md](../CHANGELOG.md) under Unreleased for user-visible changes.

## Screenshots / notes

<!-- Optional. Use synthetic, redacted data only. -->
