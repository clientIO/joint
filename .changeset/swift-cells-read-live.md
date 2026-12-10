---
"@joint/react": patch
---

useSetCell/useSetCellData - fix stale `graphProjection` reads so setters inside `transaction()` and `change:*` handlers merge over live cell state
