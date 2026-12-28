# The grid edits like a spreadsheet

Status: ready-for-agent
Blocked by: none

Decided by the user: as in Excel.

- Enter saves and goes down one row in the same column; Shift+Enter goes up. On the last row it saves and stays.
- Delete and Backspace on an active cell that edits empty it and report the edit. A required cell says why it stays.
- A click opens the editor with the caret where the click was, not with everything marked. Typing on an active cell still replaces the value.
- `editMode="row"` keeps its rule: Enter saves the Row draft.
- ADR-0034 and ADR-0036 are amended.
