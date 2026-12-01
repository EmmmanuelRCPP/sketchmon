# Results and Play again

**Labels:** feature, game-server · **Depends on:** 04 · **Spec:** §2 Phase 6, §5 `game:playAgain`, §6 state machine

## Scope
- `results = { winnerIds, endedBy }` in `room:state`; all 12 creatures visible.
- A hook to save the match (no-op until issue 07); it must never block or break the results screen.
- `game:playAgain` (host only, results only): back to `prompt` with the same 4 players and fresh prompts, creatures and images; if fewer than 4 players remain, go back to `lobby`.
- Leaving during results frees the seat as in the lobby (host passes to the lowest seat).
