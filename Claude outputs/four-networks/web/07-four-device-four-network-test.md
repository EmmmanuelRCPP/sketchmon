# Acceptance test: one match on 4 devices on 4 separate networks

**Labels:** release, testing · **Depends on:** web 02, 03, 04 and backend 02, 03, 05 (05, 06 strongly recommended)

The goal from the assignment: one full match, four devices, four different networks, three platforms.

## Setup
| Seat | Device | Network |
| --- | --- | --- |
| 1 (host) | Web, laptop browser (Vercel URL) | Home Wi-Fi A |
| 2 | Android, release APK | Mobile data |
| 3 | Windows, installed EXE | Home Wi-Fi B (another house, or a phone hotspot) |
| 4 | Web, phone browser via the lobby QR link | Another carrier's mobile data, or university Wi-Fi |

Before starting: Learner Lab started and credentials refreshed on Render (backend 03 runbook); both `/health` URLs warm; the smoke script (backend 05) passes.

## Scenarios
- [ ] Each player registers or logs in on their own device; seat 4 joins through the QR link; the host starts at 4/4.
- [ ] Prompt and 3 draw rounds complete; at least one player submits in the last 5 s and keeps their drawing.
- [ ] Battle: all 12 sprites load (S3), attacks resolve in the same order on every screen, and Android vibrates on hits.
- [ ] Mid-battle, the Android player toggles airplane mode for ~8 s, then comes back to the same seat with no forfeit.
- [ ] Results on all four devices; host presses Play again once; then everyone leaves.
- [ ] Each player's Gallery shows their 3 new creatures, on their own device **and** on one other platform with the same account.
- [ ] Note any console errors (web devtools, `Ctrl+Shift+I` on Windows, `chrome://inspect` for Android).

## Done when
- [ ] Every box above is ticked in one session, with a screen recording of at least one device for the presentation.
