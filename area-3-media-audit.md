# DTT Area 3 — Media audit checkpoint

December 4, 2026. **Overall: NOT READY / partial pass.** This checkpoint does not certify launch readiness.

## Spending boundary
- No Bunny uploads or Bunny playback requests ran in this continuation. No large file, one-hour upload, paid AI generation or bulk translation ran.
- Tiny synthetic photo and five-second video tests used ordinary private app storage, not Bunny. Both were deleted through the UI; the database readback found zero remaining AREA3 test drafts.
- A separate temporary test account was used; the owner's account, real media and identity decisions were not changed. Test-account category, agreements and bundled backdrop were saved only to exercise the real controls.

## Checked controls and results
| Page / control / flow | Result | Evidence |
|---|---|---|
| Entry → creator choice → category / content label → Continue | PASS | Actual signed-in test account reached creator setup and dashboard; no identity evidence submitted. |
| Safety and Creator Agreement checkboxes / Agree & Continue | PASS for navigation | Continued through both agreements on the test account; legal wording not audited here. |
| Private Drafts navigation | PASS | Opened the real creator preparation screen. |
| Draft title / type / Upload Private Draft / file chooser | PASS | Saved a synthetic photo, then a five-second synthetic teaser. |
| Photo DTT watermark | PASS | Downloaded preview visibly contains permanent DTT, pink second T. |
| Private photo Preview / Delete / reload | PASS | Image loaded; deletion disappeared and remained absent after reload. |
| Private teaser local encoder / saved Preview / playback / Delete | PASS | Browser processed the five-second file, preview advanced beyond one second with duration 5.015 seconds; marked frames inspected; deletion confirmed. Bunny transfer attempts: zero. |
| Back to Globe → Profile & Look | PASS | Actual phone-sized test account navigation. |
| Bundled backdrop selection / Save / reload | PASS | Neon gaming selection saved and remained selected after reload; no horizontal overflow at 390 × 844. |
| Unapproved creator custom backdrop / public portrait upload | PASS for gate | Custom image upload disabled; public photo gallery offers private preparation instead. No approval was fabricated. |
| File rejection: over 512 MiB video | PASS for current limit, FAIL for hour-video readiness | Browser rejected simulated size 512 MiB + 1 without allocating a large file. |
| File rejection: SVG backdrop / six-second smile portrait | PASS | Browser rejected unsupported SVG and portrait duration above five seconds. |
| Resumable transfer / retries / no overwrite / failure cleanup | PASS in focused tests | Included in the 88 existing media checks; not a real interrupted large upload. |
| Creator adult-approval and private-draft authorization | PASS in focused database tests | Underage, rejected, banned, forged approval, other-account and signed-out scenarios denied as applicable; approved fixture accepted. Fixtures are not real creator approvals. |
| Bunny private record permissions / source-version match | PASS in focused database tests | Provider-copy records inaccessible to ordinary roles; changed source version rejected. |
| Bunny signed adaptive playback | Previously PASS | Earlier small-clip check returned signed master/variant/segment 200; unsigned, wrong-key and expired links 403; test clips deleted. Not rerun this continuation. |

## Repairs made in this continuation
- Creator portrait and gallery links renew after 50 seconds rather than being cached indefinitely or only evicted without updating the display. Customer cartoon links renew before their existing one-hour expiry. Timers stop on leaving; gallery superseded reads are discarded.
- Feed and shelf teasers were renewing every four minutes even though their links expire after one minute. They now renew after 50 seconds; creator-page teasers also refresh instead of retaining the first link forever. Failed shelf authorization clears its old URL.
- Added five focused renewal regression tests. The existing 88 media checks passed; six existing avatar/gesture checks and the five new tests passed in subsequent focused runs. Build reports OK.
- These are frontend repairs and need **Publish → Update** to appear on the public website. The previously saved Bunny secret change already applies to deployed functions.

## Still blocked or unverified
1. **One-hour uploads: FAIL / paused.** On-device watermarking still caps video inputs at 512 MiB and prior HD timing shows impractical phone processing. No limit was raised and the watermark-before-storage rule was not changed. Owner decision on the long-video approach is still required before implementing it; report any cost before a paid or large test.
2. **Approved creator → live gallery/library → cleared customer playback: NOT VERIFIED.** Needs an eligible consenting creator and genuinely cleared content. Database has three approved identity-review rows, but that alone does not prove an eligible uploader or cleared media. Earlier statements that no approved creator exists should not be treated as current evidence.
3. **Real creator portrait upload / activation / replacement / deletion: NOT VERIFIED end-to-end.** Permission and code checks passed, but no real creator portrait or approval was used.
4. **Customer cartoon generation / save: NOT VERIFIED end-to-end.** AI generation was deliberately blocked to avoid paid work; original-selfie privacy and behavior are not certified by this checkpoint.
5. **Custom uploaded backdrop save: NOT VERIFIED end-to-end.** Re-encoding and permissions tests passed; actual bundled backdrop save/reload passed. Approved-creator custom upload and customer custom upload were not exercised.
6. **Live teaser frames / activation windows / carousel selection / rotation: NOT VERIFIED end-to-end.** Draft preview success does not verify publishing or active public teaser selection.
7. **Adaptive resolution switching, seek/resume across renewed URLs and interrupted large upload recovery: NOT VERIFIED in a real signed-in customer flow.** Server playlist/segment tests and unit tests are narrower evidence.

Area 3 remains open; Areas 4–6 have not been started by this continuation.