# Mid-match disconnects and forfeits

**Labels:** feature, game-server · **Depends on:** 05 · **Spec:** §2 Disconnects and host

`Room.forfeit` is a stub that just deletes the player, and mid-match disconnects never time out.

## Scope
- A mid-match disconnect gets the 15 s grace; reconnecting within it resumes exactly where the player was (state re-sent).
- After 15 s, or right away on `room:leave`, the player **forfeits**. They stay in `players` with `eliminated: true` and `connected: false` (so Results can still show them), but they are out of the room for joining purposes.
- Prompt phase: they get a fallback prompt so their prompt is still drawn. Draw: their unsubmitted work is skipped and they get no assignment. Battle: their creatures leave the battle (`eliminated` event) and attacks aimed at them fizzle.
- "All done" checks only count players still in the match.
- If one player is left, the match ends with them as winner (`endedBy: "forfeit"`). If nobody is left, the room is cleaned up.
- If the host forfeits, host passes to the lowest seat still in the match.
