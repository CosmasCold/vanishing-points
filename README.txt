ST. ELMO FOG + LANDWARD JETTY BUSH FILL

Extract these files directly into the Vanishing Points project root.

Then run from PowerShell at the project root:

powershell -ExecutionPolicy Bypass -File .\restore-st-elmo-fog-and-jetty-bush-fill.ps1

Then clear Next's cache and restart:

Remove-Item -Recurse -Force .next -ErrorAction SilentlyContinue
npm run dev

The script creates .before-fog-bush-fix backups before changing the two existing files.
