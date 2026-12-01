# Reconnect right away when the app comes back to the foreground

**Labels:** networking, android, medium · **Related:** backend 06

## Why
On phones the WebView or tab is suspended when the screen locks, the user checks a notification, or Android's share sheet opens (our own Share button). The socket dies, and socket.io-client only retries on its backoff schedule (`reconnectionDelayMax: 3000`) once JS runs again. Anything over the 15 s grace is a **forfeit**. Today nothing in `lib/socket.ts` or `lib/nativeShell.ts` reacts to resume, network changes, or `visibilitychange`.

## Scope
- [ ] `lib/socket.ts`: export `reconnectNow()`. If the socket isn't connected, call `socket.connect()` immediately. The existing `connect` handler already re-emits `room:join` for the current room.
- [ ] Call it on Capacitor `App` `resume` / `appStateChange` (active), on `document` `visibilitychange` (visible), and on `window` `online`.
- [ ] While `connection !== 'online'` in a room, disable the action buttons (submit, attack, switch). An action sent into a dead socket waits out the 8 s ack timeout and then shows a generic error.
- [ ] The "Disconnected (this account may have connected from another tab or device). Reload to reconnect." banner: add a **Reconnect** button so phone users don't have to find a reload.

## Done when
- [ ] Android: open Share on a creature in Results, pick nothing for 10 s, come back: same seat, no forfeit.
- [ ] Phone browser: switch from Wi-Fi to mobile data mid-draw-round: the banner shows "Reconnecting…", then the drawing submits normally.
