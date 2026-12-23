# Changes

## 0.6.0 (2026-12-23)

New:

- Numbers in circles. Every click puts the next number; the button can be held to move it to its place. If a number is deleted, the ones after it move back by one. A number can be retyped, and the next click counts on from it.
- Blur of a part of the picture. Drawings and texts stay sharp over it. The wheel changes its strength.
- Redo: Ctrl+Shift+Z, Ctrl+Y or a button.
- The program checks spelling itself with the dictionaries of Windows, macOS or Ubuntu. Misspelt words are highlighted, and up to five corrections appear under the text; Tab puts in the first one. Before, a red line drawn by the system was not seen under red letters, a text opened again was not checked, and the corrections were only in the context menu.
- Languages written in Latin, Cyrillic, Greek and Hebrew letters are checked if the system has a dictionary; on macOS, the languages of the system, English and Russian. Before, only Russian and English were.
- The arrow keys move the selected drawing by 1 pixel, with Shift by 10.
- With Shift, lines and arrows are horizontal, vertical or diagonal.
- A text has a handle that changes the size of its letters.

Changed:

- A drag moves a drawing with any tool except the pencil and the marker. Hold Ctrl to draw over another drawing. Blur is moved with its own tool or with none.
- With the text tool a text can be dragged, and a click puts the caret where it was made. Before, the whole text was selected, and the next key erased it.
- A click elsewhere only ends typing. Before, it also began another text.
- Esc goes one step back: cancels a drag, deselects the drawing, puts the tool away, and only then closes the editor. Before, it closed the editor at once, and the drawings were lost.
- Letters are not smaller than 8 pixels.

Fixed:

- On a white page the crosshair could not be seen on Windows. Now it is white with a black edge.
- A text near the edge of the area was cut off in the picture. Now it moves away from the edge, and a line longer than the area is folded.
- A click outside the area removed the area. Now it stays, and changes of the area can be undone.
- A drawing dragged out of the area could not be brought back.
- Short arrows could not be moved, only stretched.
- While a text was being typed, Ctrl+C did nothing if no letters were selected. Now it copies the area.

## 0.5.1 (2026-11-25)

Fixed:

- Closing the settings while they waited for a key left all shortcuts disabled until the program was restarted.
- Opening the settings from the tray did nothing if their window was minimized.
- F5 and Ctrl+R reloaded the editor, and the drawings were lost.
- On keyboards where Z is not in its American place, such as German and French ones, Ctrl+Z did not undo, and a letter chosen for a shortcut could turn into another one.
- A recording that was still being saved could stop the next one.
- On Linux in a language other than English, errors of video recording were not reported. A failed recording left an empty file.
- On macOS and Linux, the key of the server could be read by other users of the computer for an instant while it was being saved.
- On Windows, system audio was opened before a recording even when it was turned off in the settings.
- In the browser extension Ctrl+U showed an error.

Changed:

- The extension builds its icons without `innerHTML`, as Mozilla recommends.
- On X11, repeats of a key that is being held are ignored.

## 0.5.0 (2026-11-25)

- In a text, Enter starts a new line. A click elsewhere, Esc or Ctrl+Enter ends typing.
- The wheel changes the size of letters while a text is being typed.
- While a text is being typed, Ctrl+S and Ctrl+U finish it and then save or upload the area. Ctrl+C and Ctrl+Z do the same if the field is empty.
- The spell checker of the system underlines mistakes in Russian and English, and the context menu offers corrections. On Linux it needs the packages hunspell-ru and hunspell-en-us.
- Ovals. With Shift an oval becomes a circle and a frame becomes a square.
- Turning the wheel over a selected drawing changes only that drawing. In 0.4.0 the tool changed as well.
- “Check for updates” in the settings.
- The extension for Chrome, Edge, Opera and Yandex Browser. Its window shows the shortcuts.
- The settings are divided into sections and fit a narrow window. Contrast, the size of controls and labels for screen readers were improved.

## 0.4.0 (2026-11-25)

- A drawing can be changed at any time: a click selects it with any tool, and a double click edits a text.
- Kazakh and Belarusian, 14 languages in total. The Windows installer does not support Kazakh; choose it in the settings.
- The language moved from the editor to the settings.
- On Linux the editor fits the screen. It used to measure its window before the window was shown, and nothing could be selected.

## 0.3.0 (2026-11-25)

- A window with the settings; the tray menu became shorter.
- Configurable shortcuts for four actions: a screenshot of an area, of the whole screen, of the active window (Windows) and a video.
- On Windows both mouse buttons pressed at once can start an action, alone or with Shift or Ctrl. Off by default.
- The program starts with the system. This can be turned off.
- On Linux the program no longer uses processor time at rest. Before, it checked the keyboard twenty times a second.
- The Firefox extension, which captures the visible part of a page or the whole page.

## 0.2.0 (2026-11-25)

- System audio in video on macOS 13 and later.
- On older macOS recording starts without a delay, and recording with the microphone alone works.

## 0.1.0 (2026-11-25)

- Screenshots of all monitors on Windows, macOS and Linux.
- The editor: selection, pencil, line, arrow, frame, marker, text, eight colors, undo.
- Drawings can be moved, resized, recolored, retyped and deleted.
- Video of an area with system audio and the microphone; on macOS with the microphone only.
- Copying, saving as PNG, uploading to your own server.
- The server for uploaded screenshots.
- 12 languages.
