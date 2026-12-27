# @sequill/cli

## 1.1.3

### Patch Changes

- 1066511: Schema designer: an enum's values can also be reordered by touch, and rows make room as you drag.
- 330d06b: Schema designer: saving a new table under the name a renamed table gave up no longer mixes up the two tables' colors.

## 1.1.2

### Patch Changes

- ff9537e: Primary keys, foreign keys, unique columns, indexes and triggers each have their own icon, the same in the grid, the row panel, the structure page, the sidebar and the schema designer. A composite key names its other columns. Point at one to see what it means, or open the list of icons with the question mark button.
- b8f97be: Schema designer: auto-arrange groups related tables, also by their names when there are no foreign keys, and uses the whole canvas instead of one long column. Editing a table no longer moves the others.

## 1.1.1

### Patch Changes

- b1aa61f: The database menu is shorter: both downloads are under Download, and the sample database is offered there only while you have no databases (it stays in the Jump to menu, Ctrl K).
- 26d56db: Schema designer: drag a table's columns, or use the arrow keys, to change their order. "Add column" is smaller.
- f1766f5: Schema designer: a click on the empty canvas closes the color picker and the column editor.
- fdc960d: Query page: Export is now at the bottom, next to the row count of the results it saves.
- 71d06ee: Saved queries in the sidebar can be grouped in folders: make a folder, then drag queries into it, or into the order you like. Deleting a folder keeps its queries.

## 1.1.0

### Minor Changes

- fc46f4f: A change that was saved is no longer reported as "database is locked" when an assistant keeps the list of databases busy at the same moment. Running it again because of that message could make the change twice.
