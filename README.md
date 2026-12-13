# Recall Objects

Serve this folder over HTTP(S) so the 3D intro can load GLB files. No build required.

Local preview: python3 -m http.server 8765 --bind 0.0.0.0
Use your computer’s LAN address on a phone connected to the same Wi-Fi. Localhost QR codes do not reach another device.

Tap Enter, then tap once for a closer view and again for the top view. In the top view, drag outside the tape to orbit up to 35°; release to return to the top view. Drag the tape left to open the parcel; release and resume at any point. Keyboard: Enter to advance, Left Arrow to peel. Only box.glb and tape.glb are loaded; gallery.glb is the original camera reference. Pull the red corner down and left to peel, or focus it and press Enter. Tap each parcel once it stops to send it on. After five parcels, choose What is it? to open the writing form.

Open Archive All or Write a memory from the header menu. The editor requires contents, a memory of up to 300 characters, at least one sense and public consent. Names, places and doodles are optional and public. Never use a real signature. The endpoint in js/archive.js reads and writes Google Sheets via apps-script/Code.gs.txt. Set column Q to Hidden to exclude an entry from the next fetch. Keep the spreadsheet private.

Content is in js/content.js. Original test-cube.html and existing assets are preserved. Figma image assets are local; Google Fonts needs an internet connection, with system fallbacks.

Mobile Safari touch/keyboard behavior still requires physical-device testing.

## File structure

Open index.html through Live Server. box.html and archive.html are fragments, not standalone pages.
- index.html / css/intro.css / js/intro.js: landing, desktop QR notice, 3D scene and gestures.
- js/app.js: loads both fragments on Enter, mounts once, manages restart and the 2 s overlay followed by the 1.5 s title/menu fade.
- box.html / css/box.css / js/box.js: shared shipping form, viewer, peel and conveyor. Edit memories in js/content.js.
- archive.html / css/archive.css / js/archive.js: writing controls and validation. Template IDs archive-* correspond to data-archive slots in box.html.
- css/common.css: fonts, base rules, shared header and desktop layout.
- assets/ and vendor/ retain their previous paths.

Keep backups/ out of public deployments. To restore the pre-split version, extract backups/before-split.zip into a separate empty folder.
