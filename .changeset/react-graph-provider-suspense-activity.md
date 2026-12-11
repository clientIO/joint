---
"@joint/react": patch
---

<GraphProvider /> - fix a crash when a `<Suspense>` above it suspends again or an `<Activity>` hides and shows it, and keep the graph store, its graph and the edits made meanwhile
