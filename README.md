# Recall Objects

Serve this folder over HTTP(S) so the 3D intro can load GLB files. No build required.

Local preview: python3 -m http.server 8765 --bind 0.0.0.0
Use your computer’s LAN address on a phone connected to the same Wi-Fi. Localhost QR codes do not reach another device.

Tap Enter, then tap once for a closer view and again for the top view. In the top view, drag outside the tape to orbit up to 35°; release to return to the top view. Drag the tape left to open the parcel; release and resume at any point. Keyboard: Enter to advance, Left Arrow to peel. Only box.glb and tape.glb are loaded; gallery.glb is the original camera reference. Swipe the cube left/right to explore Top → Front → Right → Back → Left → Bottom. Arrow keys also navigate. Pull the red corner down and left to peel, or focus it and press Enter.

Bottom: Write activates the form. Caption and memory description are required; person/place fields are optional. Leaving the face clears the form. Complete currently validates only and explains that Google Docs is not connected. Nothing is submitted or stored.

Content is in js/content.js. Original test-cube.html and existing assets are preserved. Figma image assets are local; Google Fonts needs an internet connection, with system fallbacks. Object dates, dimensions and personal names remain unconfirmed. Archive storage and a public list are not implemented.

Mobile Safari touch/keyboard behavior still requires physical-device testing.

## File structure

Open index.html through Live Server. box.html and archive.html are fragments, not standalone pages.
- index.html / css/intro.css / js/intro.js: landing, desktop QR notice, 3D scene and gestures.
- js/app.js: loads both fragments on Enter, mounts once, manages restart and the 2 s overlay followed by the 1.5 s title/menu fade.
- box.html / css/box.css / js/box.js: shared shipping form, viewer, peel and swipe. Edit memories in js/content.js.
- archive.html / css/archive.css / js/archive.js: writing controls and validation. Template IDs archive-* correspond to data-archive slots in box.html.
- css/common.css: fonts, base rules, shared header and desktop layout.
- assets/ and vendor/ retain their previous paths.

Keep backups/ out of public deployments. To restore the pre-split version, extract backups/before-split.zip into a separate empty folder.
