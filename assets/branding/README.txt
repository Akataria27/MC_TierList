MC TIER LIST - BRANDING IMAGES
==============================
The two source images for the app icon and the logo at the top-left of the window.
These are our own images (nothing from Mojang), so they are fine to keep in the repo.

app-icon/icon.icns
  The app icon (macOS format, contains every standard size up to 1024 px).

top-left-logo/logo-120px-tall.png
  The wordmark shown in the top-left of the app window (120 px tall).

WHERE THE APP USES THEM
  Packaging:  build/icon.icns (Mac), build/icon.ico (Windows) and build/icons/*.png (Linux) are cut from the icon above;
              package.json points electron-builder at them. If the icon changes, replace these copies too.
  Window:     main.js sets build/icon.png as the window icon (Windows, Linux) and the Dock icon when running from source on a Mac.
  Top-left:   app/img/logo-40.png, logo-80.png and logo-120.png are the same logo at 1x / 2x / 3x; app/js/app.js picks one by screen.

IMAGE PROMPTS
  The prompts used to generate this artwork were not recorded in the project.
  Paste them below (tool or model used, date, prompt) so the images can be recreated or tweaked later.

  App icon:
    Tool / model:
    Date:
    Prompt:

  Top-left logo:
    Tool / model:
    Date:
    Prompt:
