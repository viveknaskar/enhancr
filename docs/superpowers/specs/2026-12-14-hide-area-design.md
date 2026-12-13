# Hide an Area: Design

**Why:** People often need to hide a face, number plate, or address before sharing a photo. Enhancr never uploads the photo, which matters most for exactly this. What's hidden must stay hidden in the saved file.

## Approaches

- **A. Boxes that stay editable (chosen).** Each box is remembered with the photo's other edits and drawn each time the photo is. Boxes can be moved or removed until download, and Undo works.
- **B. Paint over the photo on Done.** Simpler, but a box can't be adjusted afterwards, and each undo step would need a copy of the whole photo.
- **C. A brush.** Good for odd shapes, but fiddly on a phone and easy to leave gaps with.

## What people see

A **Hide Area…** button beside Crop… in Edit. It isn't called Blur, because Detail already has a Blur slider for the whole photo.

```
Transform
  Drag on the photo to hide an area.
  Style   [ Cover | Pixelate | Blur ]
  Cover is safest for text and numbers.
  [ Add Box ]        [ Remove Box ]
  [ Cancel  ]        [ Done       ]
```

- Dragging on an empty part of the photo draws a box. Tapping a box selects it, to move, resize, restyle, or remove.
- Style applies to the selected box, and to new ones after it. The first is Cover.
- Add Box puts one in the middle, for anyone not dragging. Arrow keys move the selected box, and Delete removes it.
- Done keeps the boxes as one undo step. Cancel puts everything back as it was.

## Keeping it hidden

- Boxes change the photo's pixels before every other edit, so no slider can bring detail back.
- **Cover** is solid black, with nothing of the original behind it.
- **Pixelate** and **Blur** are strong, and scale with the box. They have no strength slider, since a weak setting only looks safe. They suit faces; text under them can sometimes be worked out, and the panel says so.
- Downloads and copies are new files, without the original's location, camera details, or built-in thumbnail.
- The same boxes apply in Convert, Reduce, and Split. If a box can't be drawn, the save stops with a message, never with the area showing.

## Calls made while writing this up

- **Boxes stick to the photo.** Rotating, flipping, straightening, or cropping later moves them with what they cover.
- **While placing boxes,** the photo is shown whole and unstraightened, as Crop already shows it whole. Turns and flips still show.
- **Compare** still shows the original, on screen only.
- **Blur is done by shrinking and enlarging,** because Safari's canvas ignores blur filters.

## Not included

Finding faces automatically, shapes other than boxes, other cover colors, and hiding areas across a batch.

## How it will be checked

Besides the usual tests: download a photo with known text under each style, in every format and with each rotation and flip, and confirm from the saved pixels that Cover is solid. In PNG, which loses nothing, also confirm that nothing outside the boxes changed. Then try it by touch at phone size.
