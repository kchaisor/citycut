# Feature: Edit single blocks

## What it does

You can change Auto's result one building or segment at a time. Tap a proposed block in the 3D view to select it. You can then change its height, move it, resize it or delete it. Floor area, coverage and FSR update as you go.

## What it looks like

Screens this touches: the 3D view (proposed blocks), and the Blocks panel on desktop and iPhone.

- Select: tap or click a proposed block while the Blocks panel is open. It gets the parcel-blue outline, and a "Selected block" card appears in the panel showing storeys, height, footprint and floor area.
- Height: drag the small arrow handle on the block's roof up or down, one storey per step. The card also has − and + buttons for storeys.
- Move: drag the block across the ground. It stays inside its parcel.
- Resize: drag the handles in the middle of each side to make the block longer, shorter, deeper or thinner. Length and depth are also number fields on the card.
- Delete: a Delete button on the card, or the Delete or Backspace key on desktop.
- Undo: Ctrl/Cmd+Z undoes the last edit. "Reset edits" on the card's parcel puts back Auto's layout.
- Once you edit a block, that parcel keeps your edits and Auto stops re-planning it, the same way editing a value turns Auto off today. Turning Auto back on asks before it replaces your edits.
- Edits are saved with the parcel and appear in the 3D model, the 2D drawing and the exports.
- On iPhone, tap selects and one-finger drag moves. The card uses buttons and fields for height and size, without needing tiny handles.

## How we'll know it works

- [ ] Clicking a block selects it, and the card shows its numbers.
- [ ] Dragging the roof handle changes storeys, and floor area and FSR update straight away.
- [ ] A block can be moved and resized but can't leave its parcel.
- [ ] Delete removes a block, and undo brings it back.
- [ ] Edits survive a page reload, and they show in the drawing view and the export.
- [ ] Turning Auto back on asks first, then replaces the edits.
- [ ] Works on iPhone with tap and buttons.

## Out of scope

- Rotating blocks, snapping to other blocks, and drawing a brand new block by hand.
- Apartment layouts and lift and stair cores. These come in a second spec, built from Parti's findings.
- Checking setbacks again after an edit. The card shows a note if a block now sits inside a setback, but doesn't stop the edit.

## Estimated runs

- About 3 to 4.
