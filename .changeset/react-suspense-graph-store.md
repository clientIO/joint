---
"@joint/react": patch
---

<GraphProvider /> - fix a crash when a `<Suspense>` above it suspends again or an `<Activity>` shows it again, and keep the graph and its edits
