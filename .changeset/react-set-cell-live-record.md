---
"@joint/react": patch
---

useGraph - fix `setCell()` and `setCellData()` to merge over the live cell, so an edit made earlier in the same `transaction()` or by a `change` listener is no longer overwritten
