# The design system

Every panel, list, menu, field and tooltip in Bezier is built from one set of parts in
[`packages/ui/src/system`](../packages/ui/src/system), imported as `@bezier/ui/system`. Plugins get
the same parts through the SDK, and a look can restyle all of them at once. This page says what is
there, how it behaves, and how to build with it.

## Why one system

A panel that draws its own list ends up a pixel off from the next panel's list, closes on Escape
when the other does not, and scales differently when the text grows. One system means a list is the
same list everywhere: the same edges, the same hover, the same menu on right-click, the same reaction
to the keyboard. It also means a fix or a new look lands everywhere at once.

The grid is enforced by a test, not by care: [`e2e/system/grid.spec.ts`](../e2e/system/grid.spec.ts)
measures every part in every density, interface scale and theme, in Chromium and WebKit.

## Sizes: one grid, every scale

Sizes are computed in [`tokens.ts`](../packages/ui/src/system/tokens.ts) for each density
(comfortable, compact) and interface scale (small, default, large), as whole pixels, and written to
`tokens.generated.css` by `pnpm tokens`. Nothing sets a size of its own; everything reads these:

| Token | What it is |
| --- | --- |
| `--grid-inset` | From a panel's edge to every band and field in it |
| `--grid-band-radius` | A row's or field's corner: the panel's radius minus the inset, so corners are concentric |
| `--grid-pad` | From a band's edge to its first and last column |
| `--grid-icon`, `--grid-gap` | The icon column, and the space before the text column |
| `--grid-row`, `--grid-row-gap` | A row, and the space that keeps two filled rows from touching |
| `--grid-field`, `--grid-control` | A field's height and a button's |
| `--grid-indent` | One level in a tree: a child's icon sits under its parent's name |
| `--text-size`, `--text-size-sm` | Text, scaled with everything else |
| `--panel-width`, `--rail-*` | The docked panels and the rail, which grow with the scale too |

A panel's head, search field, groups and rows all share one left edge, one icon column, one text
column and one trailing edge. Counts, initials, eyes, chevrons and the head's last button end on that
trailing edge.

## Looks

A look is the colours, type, radii and glass of the interface: a named set of tokens
([`looks.ts`](../packages/ui/src/system/looks.ts)). `native` is the house look, in dark and light. A
look can change only the keys in `LOOK_KEYS`; sizes are not among them, so a look can recolour and
reshape every surface but never move an edge. Values are checked (`refusal`), so a look cannot inject
anything but colours, lengths, fonts, blurs and shadows. `applyLook(document, look)` puts one over
`native`, and `applyLook(document, null)` takes it off.

## Parts

| Part | For |
| --- | --- |
| `Panel` | Anything docked or floating with a head: side panels, inspectors, plugin panels |
| `List`, `Group`, `Row` | Every list and tree. A row has an icon, a name, a quiet trailing value, and actions that replace it on hover. Rename happens in place |
| `ScrollArea` | A scrolling list. Its thumb lies in the panel inset, beside the rows; the edges fade only where more lies beyond |
| `SearchField`, `TextField`, `NumberField` | Fields on the grid. A number can be typed, stepped with the arrows, dragged, or reset |
| `Button`, `IconButton`, `Buttons` | Actions. One `primary` per view; an icon button names itself in a tooltip |
| `Segment`, `Switch`, `Dropdown` | Choices: two to four, on and off, or a list |
| `Setting`, `Fields` | A name with its control, and controls in columns |
| `Menu`, `useMenu` | Every menu: title bar, right-click, a row's "…", dropdowns, submenus |
| `Dialog` | A panel over a scrim, with the main action last |
| `HintPill`, `BottomBar` | One line over the canvas, and the one bar at its foot |
| `CommandSearch` | ⌘K: every command and what can be done with the selection |

Look at all of them in every state at `/?system` (add `&density=compact`, `&scale=large`,
`&theme=light`).

## Behaviour

**Escape** closes the topmost thing and nothing else, in this order: a menu, a dialog, a tool, a
panel ([`layers.ts`](../packages/ui/src/system/layers.ts)). In a text field the field goes first: it
puts its value back. A dialog belongs to the screen it was opened on and closes when that screen
does. Register with `useLayer('panel', open, onClose)`.

**Menus** grow from their trigger and flip instead of being cut off at a window edge. A submenu stays
open while the pointer travels toward it (the safe triangle, widened by 15°), and closes after two
moves outside it. Arrows move, a letter jumps, Enter chooses, focus goes back to the trigger. A grey
item says why in its tooltip. A menu never runs past the window: a long one scrolls, and with
`search` it gets a field that narrows the items as one types. An item with `keepOpen` (a tick in a
list of several) leaves the menu open, so several can be chosen in a row.

**Dropdowns** open the same menu, with the current choice ticked. Options with a `group` are listed
under its heading. Where a dropdown sits in a cell of its own shape (an inspector parameter, a pill
on the canvas), `face` draws the trigger and the menu stays the system's.

**Dialogs** take focus, keep Tab inside, and give it back when they close. An `alert` dialog (a
confirmation) focuses its first action, so Enter never deletes by accident.

**Rows** are named by their name, not by the buttons in them. Dragged with `watchRowDrag`, a row
lands on another (into a folder) or, with `between`, above or below it, with a line where it will go.

**Tooltips** come from `data-tip` (and `data-tip-key` for a shortcut), not `title`: they show after a
moment, then at once for the next one, and follow the look.

**Actions** are declared once per kind of thing ([`actions.ts`](../packages/ui/src/system/actions.ts)):

```ts
registerActions<Body>('body', (body) => [
  { id: 'rename', label: 'Rename', group: 'edit', shortcut: 'F2', run: () => rename(body) },
  { id: 'delete', label: 'Delete', group: 'delete', run: () => remove(body) },
]);

// The row's right-click, its "…", and the command search all read them:
<Row onContextMenu={(event) => menu.open(event, menuFor('body', body))} … />
```

Groups come in a fixed order (open, edit, arrange, view, file, delete), and delete is last and red.

## Building a panel

```tsx
<Panel label="Bolts" title="Bolts" actions={<IconButton label="More"><MoreIcon /></IconButton>}>
  <SearchField icon={<SearchIcon />} value={query} onChange={setQuery} placeholder="Find a bolt" />
  <ScrollArea>
    <List label="Bolts">
      <Group title="Metric" trail={<span>{metric.length}</span>} />
      {metric.map((bolt) => (
        <Row key={bolt.id} icon={<BoltIcon />} name={bolt.name} trail={<span>{bolt.length}</span>}
             selected={bolt.id === selected} onClick={() => select(bolt.id)} />
      ))}
    </List>
  </ScrollArea>
</Panel>
```

The panel styles nothing inside itself. If it needs something the system does not have, the system
gets it first, with a state in the gallery and a measurement in the grid test.
