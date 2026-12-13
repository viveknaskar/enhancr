# Batch Convert and Reduce: Design

**Why:** Enhancr opens one image at a time. Someone with a folder of photos to shrink or convert has to repeat everything for each one. They want to choose the files, set things once, and get them all back together.

## Approaches

- **A. Inside Convert and Reduce (chosen).** Opening several files turns the photo area into a list. Same settings, nothing new to find.
- **B. A separate Batch tab.** Easier to build, but repeats both settings panels and adds a fifth tab, which is tight on phones.

## Goals

- Choose, drop, or paste several images. One file still opens as before; with a list open, new files join it.
- The list shows each file's picture, name, size, and state, with Add, Clear, and remove.
- One press converts the files one at a time and saves one ZIP. Determinate progress, with Cancel.
- A failed file never stops the rest. The ZIP has every file that worked; failed rows say why.
- Names are kept, with the new extension. Repeats become `photo.jpg` and `photo-2.jpg`.
- Reduce resizes by a percentage or a longest side in pixels, and never enlarges.
- Limits: 50 images, 25 MB each.

## Not included

Before-and-after previews, settings per file, batch editing, batch splitting.

## Calls made while writing this up

- **Edit and Split** keep the list in view and say they work on one image, with buttons to Convert All or Reduce All. Dropping files on the start screen opens Edit, so this is where most people first meet the list.
- **Unsupported or oversized files** are skipped with a message, not listed.
- **A size limit that can't be met** counts as a failure. A file over the limit is never saved.
- **Changing a setting** after a run returns every row to waiting, since its result no longer applies. Settings are locked during a run.
- **Cancel** discards the run; nothing is downloaded.
- **One result** is saved as the image itself, not a ZIP.
- **Unsaved edits** to an open image get the existing "Replace this image?" question first.
- **Memory:** one image is decoded at a time, thumbnails are made one by one, and the ZIP is built from file parts instead of one large copy.

## Speed

Measured on a 12 MP photo at 70% size: JPG and WebP under a second; AVIF with a size limit about 12 seconds.
