# Merge the review fixes for #7 / #8 into master

**Labels:** bug, game-server · **Blocks:** every issue below

PR #11 merged only the first commit of the Socket.IO/rooms work. The review-fix commit was never pushed, so `master` is missing:

- the 15 s lobby reconnect grace: a disconnected player keeps their seat forever and a dropped host blocks the lobby;
- `game:start` refusing to start while a player is disconnected (`NOT_ENOUGH_PLAYERS`);
- re-sending `room:state` to a socket that reconnects (spec §5);
- deleting a room nobody is connected to after 5 minutes;
- `ALLOW_DEV_LOGIN=0` in `.env.example`, plus a warning when it's on with `PORT` set;
- the CI workflow `.github/workflows/tests.yml`, and moving the old TCP server to `legacy/`.

## Done when
- [ ] The commit is on `master` and `pytest` passes, including `tests/test_socket_server.py` in CI.
