# Detect dropped mobile connections faster (Socket.IO ping settings)

**Labels:** networking, medium · **Depends on:** 01

## Why
`socketio.AsyncServer(...)` in `server/app.py` uses the default heartbeat: `ping_interval=25`, `ping_timeout=20`. A phone that loses signal or switches between Wi-Fi and mobile data usually doesn't close its socket cleanly, so the server keeps it "connected" for up to ~45 s before the `disconnect` handler runs and the 15 s reconnect grace (spec §2) even starts.

On one LAN this never shows. Across 4 networks it does:
- The lobby shows a gone player as connected, and the host can start a match that immediately stalls.
- In battle, the dead player only gets auto-attacked after each 30 s turn timer, for up to a minute before the forfeit, while the other 3 wait.

## Scope
- [ ] Set `ping_interval=10, ping_timeout=10` (about 20 s worst case before the grace starts). Keep it a module constant next to `MAX_HTTP_BUFFER_SIZE`, with a comment linking spec §2's 15 s grace.
- [ ] Check that socket.io-client 4.x on the web side needs no change (it follows the server's values from the handshake).
- [ ] Test: a client that stops answering pings is marked `connected: false` within ~20 s (python-socketio test client, or the smoke script with a client that kills its transport).

## Done when
- [ ] Turning on airplane mode on a phone mid-lobby shows it as disconnected to the other players within ~20 s, and the seat is freed ~15 s after that.
