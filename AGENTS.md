<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Camera recordings use browser MediaRecorder with a canvas-filtered video stream and cloned microphone audio; the resulting File goes through the existing Bunny upload flow so camera filters are preserved in posted videos.
- Group live uses a six-seat, row-locked join RPC and expiring membership heartbeats; browser WebRTC mesh exchanges participant-scoped database signals so video and audio are not merely local previews.
- Visited feed tabs remain mounted with inactive players paused, five-minute query freshness and thirty-minute cache retention; players share one lazy HLS import and only buffer the active and next entry to limit bandwidth.
- Offline feeds persist public metadata per tab with Following scoped by account; complete Bunny MP4s and posters use a bounded Cache API store, while a generated, preview-guarded service worker caches only public Fun/Chat HTML shells and hashed assets, never private account responses.
- Feed and profile follow controls share the relationship query hook so changes stay synchronized and refresh follower counts and the Following feed.
- Feed video gestures distinguish delayed single taps, double taps, and movement-cancelled long presses; downloads prepare a video Blob before a separate save click to preserve mobile user activation.
- Chat presence uses caller-scoped expiring heartbeat timestamps while Chat Side is visible; the online/typing preference clears shared presence, and typing writes are throttled independently from presence.
- Post edits use a browser canvas and Web Audio export before Bunny upload; completed uploads are retained for save retries, and successful posts invalidate feed queries.
- Splash timing runs once after hydration; shared theme-token comet loading is used for feed and player so stage changes cannot restart launch timers.
- APKs compile the local TanStack SPA shell and all route chunks through the dedicated native compatibility build; never download published HTML/assets, while server functions still use the published origin.
- Android uses Capacitor 7 with API 24 minimum, Chrome 51-targeted SystemJS/polyfills, flattened legacy CSS, and a build-time transpiled native bridge; device-dependent media APIs still require physical-device verification.
- Fire WebRTC uses expiring database memberships and recipient-scoped durable signals; initialize media before negotiating so late joiners and spectators receive real streams securely.
- Fullscreen live rooms render in a body portal so feed stacking contexts cannot place navigation above live controls.
- Native server functions keep TanStack serialization and bearer authentication but use Capacitor HTTP to the published origin with a buffered readable-body fallback; bundled APKs have no local server-function runtime or old-engine Fetch streams.

- Private avatar paths resolve to short-lived signed URLs through the shared Avatar, so feed and chat use one photo source.
- Shared avatars retain gradient initials until an image loads successfully; failed images never display broken-image text.
- Chat list filters and compact dates live in a browser-safe helper; Market selects conversations with current listing sellers and status avatars open photo viewers rather than invented story records.
- Profile photo pickers update the selected side's independent profile field and invalidate account queries; Chat identity uses its own photo, name and About fields.
- Private chat history, phone setup and the durable outbox are account-scoped browser storage, never private-page service-worker caches; successful message inserts use stable UUIDs and reconcile duplicates before removing the queue entry.
- Chat preferences are account-scoped under the chat namespace; Fun post defaults use a separate namespace and seed the real post editor.
- Message deletion is explicitly local-only; cancelling a queued message removes it from the outbox before it can be sent.
- Live entry and market posts share an explicit rewarded-ad gate; cancellation never executes the action and web bypass never simulates an ad.
- Native launch hides after the first hydrated frame and hands off to the session-scoped glowing splash, preventing duplicate tab openings.
- Native Google sign-in opens the managed public broker in Capacitor Browser and returns through the existing app deep link; Google blocks OAuth inside embedded WebViews.
