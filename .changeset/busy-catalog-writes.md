---
"@sequill/desktop": patch
"@sequill/cli": patch
---

A change that was saved is no longer reported as "database is locked" when an assistant keeps the list of databases busy at the same moment. Running it again because of that message could make the change twice.
