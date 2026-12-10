MC TIER LIST  -  offline Minecraft item tier list
==================================================

RUNNING IT (macOS)
  1. Install Node.js (LTS) from https://nodejs.org  - one time.
  2. Double-click  start-mac.command
     * First launch downloads Electron into this folder (needs internet ONCE).
       After that it never touches the network.
     * macOS may say the file is from an unidentified developer. Right-click it,
       choose Open, then Open again. If it still refuses, run this once in Terminal:
           xattr -dr com.apple.quarantine /path/to/mc-tierlist

RUNNING IT (Windows)
  1. Install Node.js (LTS) from https://nodejs.org  - one time.
  2. Extract the whole zip first (right-click > Extract All). Do not run it from inside the zip.
  3. Double-click  start-windows.bat
     * First launch downloads Electron into this folder (needs internet ONCE).
     * If Windows SmartScreen appears: More info > Run anyway.
     * Your Minecraft jars are in  %APPDATA%\.minecraft\versions  (paste that into a file dialog).

HOW IT WORKS  (version 0.3: columns)
  Categories are TABS under the top bar. Click a tab to show or hide that
  category's column; "View all" shows every column side by side. Each column has
  a "Not ranked yet" tray and its own tier rows (S-F by default; edit them from
  the column's ... menu > Edit tiers). Right-click a tab for the same menu.

  "Needs sorting (N)" shows only the categories that still have items in their "Not ranked
  yet" tray (the tabs of those carry an orange count). Click a tab to jump to one category.

  "Merge" (next to View all) combines the shown categories into one list: tiers with
  the same label are joined, and each item keeps its category colour as a border.
  In Merged view you can drag an item to another tier: it moves to the same-named tier of
  its own category. It is only a view - your categories are untouched; click Merge again to go back.

  The DOCK along the bottom holds every item you haven't sorted yet.
    * Click an item to select it; Shift-click selects a range, Cmd/Ctrl-click
      toggles, "Select all shown" (or Cmd/Ctrl+A) takes everything that matches the
      filter. Filter by name, #tag, or the tag drop-down.
    * Drag the selection onto a TAB or column header (it lands in that category's
      tray), or straight onto a tier row. Drag ranked items between tiers and
      columns, or back onto the dock to un-rank them.
    * Drag the thin bar on the dock's top edge to make it taller or shorter (double-click
      resets), and use the slider in its toolbar to change item size. Both are remembered.
    * Pick a tag, then "Category from this tag" makes a category pre-filled with
      all matching unsorted items. "Category from selection" does the same for
      what you have selected. Right-click any item for more (move to...).

  Rate with the keyboard: click tiles (e.g. in a category's "Not ranked yet" tray) and press
  the tier's letter (S/A/B/C/D/F by default) or its number (1 = top tier) - each tile goes to that tier of
  its own category. With one tile selected, the next tray tile is selected for you, so you can just keep pressing.
  If two tier names start with the same letter, the later one uses the next free letter in its name
  ("Good" = G, "Great" = R). R on its own opens Random item, so use the number for a tier on R.

  TIER LISTS: the button next to the logo switches between lists, and makes, renames, duplicates, deletes,
  saves and loads them. Each list has its own Minecraft version (shown next to its name in that menu): New tier
  list asks which version to use, and importing a jar only changes the lists on that version. The ... menu has "Remove all items..." to empty the open list's categories.

  Random item (button, or press R; called "Sort cards" before 0.4.5) shows one random unsorted item at a time:
      1-9   the categories YOU pinned to number keys (✕ frees a number, "+ number" on a
            list row assigns the lowest free one; saved with your progress). Until you
            change them it is the first nine tabs. Every other category is in the
            scrollable list below - just click it. A star marks the best tag match.
      /     filter that list by name
      S A B C D F   place it in that tier. Pressing a letter with no category chosen uses
            the starred best match, so one key sorts an item.
      -     put it in the category's tray unranked      N   "Not sure" category
      Space skip      Cmd/Ctrl+Z undo the last one      Esc close
  Done: from the ... menu a category can be marked Done. It locks (nothing moves
  in or out) so later imports can't disturb it.
  Undo / Redo   toolbar buttons, or Cmd+Z / Shift+Cmd+Z.
  Save as image exports a category as a PNG (its ... menu).

SAVING
  Automatic. A moment after every change the open tier list is written to its file
  (the "Saved" badge at the top right confirms it), so you can quit any time. Backups: see below.

SHARING PROGRESS WITH A FRIEND (the Share button)
  Share > Copy code gives one block of text (about 11,000 characters for 1,500
  ranked items) that contains your whole list: categories, tiers and
  every placement. Your friend pastes it under "Load a code" and their list
  opens as a new tier list identical to yours.
  * The code carries rankings and the Minecraft version, not pictures. The new list is made on that version:
    straight away if your friend's app already has it, otherwise its items are imported from their own jar
    of that version. Items they don't have show as "?" tiles until then.
  * Loading never changes the friend's other lists.
  * Chat apps sometimes cut long messages: use "Save code as file" and send the
    .txt, and the friend uses "Load code from file". A damaged or incomplete
    code is detected and refused.
  * There are no short codes: the app is offline, so the code IS the data.

YOUR DATA (all inside this folder, in data/)
  versions/       one folder per Minecraft version you imported, each with:
    library.json    the item list (id, name, image, version added, tags)
    items/          the icons drawn from your jar
    snapshots/      pre-import copies used by Undo last import
  progress.json   your first tier list; autosaved a moment after every change
  lists/          your other tier lists, one file each
  lists.json      the names of your lists and which one is open
  backups/        automatic copies of each list (every 30 min of use, newest 30 per list), plus deleted lists
  Copy the whole folder (without node_modules) to move everything to another computer.
  Menu > Export progress / Restore progress from file make a portable copy.

LOADING THE ITEMS FROM YOUR OWN MINECRAFT  (version 0.2)
  The app ships EMPTY: no Minecraft art is included. Items are read from the game
  jar on your own computer.
  Menu (the three dots) > Import items from Minecraft...
    * Installed launcher versions are found automatically (macOS
      ~/Library/Application Support/minecraft/versions, Windows
      %APPDATA%\.minecraft\versions, Linux ~/.minecraft/versions). Or choose any
      client jar with "Choose a jar file...". Run the game version once in the
      launcher first so its jar is downloaded.
    * Works with Minecraft 1.13 and newer. Minecraft 1.12 or older, server jars and
      jars that are not the game are refused with a message that says which it is.
    * ~1,800 icons are drawn in a few seconds: flat items use their sprite at
      native size; blocks and chests, banners, heads, shields etc. are drawn as
      128x128 icons the way the inventory shows them. Also generated: potions,
      splash, lingering, tipped arrows (25 each) and one Enchanted Book per
      enchantment (max level). Names come from the game's own English text.
    * Any item that can't be drawn gets a magenta/black placeholder icon and is
      listed in the import summary; the rest of the import is never affected.
  Share codes carry rankings only. Friends import their own jar.

TAGS
  Every item carries the game's item tags (#minecraft:planks ...). Right-click an
  item (on a tile or in the Unrated grid) to see them all. The Unrated browser has a
  tag filter (very broad/tiny tags hidden unless "all tags" is ticked); typing
  "#planks" in the search box also matches tags. Category tiles don't show tags.

DONE CATEGORIES
  Category tile menu or List options > Mark as done. A done category shows a green
  check on its tile, is locked (no moving, adding, removing, cover or tier edits,
  no delete) and is not offered when placing items. Sub-categories inside it are
  locked too. Reopen it from the same menu. Done marks travel in share codes.
  New game items that look like they belong in a done category are flagged
  (check badge in the Unrated grid, "Fits a finished list" filter, banner inside).

REQUESTS AND WORKING WITH AN AI  (for contributors)
  Changes the app needs are tracked as GitHub Issues: https://github.com/Akataria27/MC_TierList/issues
  1. Anyone with a GitHub account can open an issue (New issue > Change request). It starts with the "needs-review" label.
  2. A maintainer reads it and swaps that label for "approved". Only approved issues are worked on.
  3. To work on them with an AI: open your AI tool (Claude Code or another) in your cloned copy of this folder. It reads AGENTS.md,
     lists the approved issues, and reports them back to you. You choose which to do; it makes the changes locally so you can test them.
  4. When you are ready, ask it for a commit message. A line "Fixes #12" in the message closes issue 12 when the commit reaches main.
  To get an AI up to speed in a brand new conversation, open it in your cloned folder and say:
     "Read README.txt and AGENTS.md, then wait for instructions."
  After that you can describe a change in a sentence ("full screen is hard to exit on Windows"). It checks nobody has already asked for it,
  then shows you a plain-text DRAFT of the issue. It asks after every version whether you want changes, and you go back and forth until it is right. Only when you confirm the draft does it give you
  the ready-to-paste "gh issue create ..." command (it never gives the command before that). Say "list the approved issues" to see what is ready to work on.
  The AI never commits or pushes by itself. One-time for maintainers: install the GitHub CLI (cli.github.com), run  gh auth login,
  then  bash scripts/setup-issue-labels.sh  to create the labels.

UPDATING TO A NEW MINECRAFT VERSION
  Open the list you want to move and import the new jar. Only that list moves to the new version (lists that
  are already on the same version as the jar are refreshed too). The app compares the jar with the list's items:
    * new items get a NEW badge and a "New in 26.x" filter chip until you rate
      them (or press "Clear new flags")
    * removed items stay, marked "removed in 26.x", and are no longer offered
    * items renamed by the game (same icon, new id) are detected and your ranking
      moves with them (you confirm first)
    * re-importing the same version just refreshes icons, names and tags
  Before every import a snapshot is kept (data/snapshots, last 10).
  Menu > Undo last import restores the previous library; items that import added
  and that you ranked since are un-ranked (you are warned first).



NEW IN 0.4.0
- Game look: the whole program uses Minecraft's own pixel font. It is built from YOUR copy of the game when you import
  (nothing from Minecraft is bundled). If you imported before, use the ... menu > "Install game font and tabs from Minecraft...".
- Category tabs are now creative-inventory style icon tabs. Pick the item shown on a tab with right-click > "Tab icon..."
  (or the category's ... menu). Hover a tab for the category name and counts. Click toggles its column; drop items on it to add them.
  A small number on a tab is how many items are not ranked yet; a check mark means Done.
- Merged view just says "Merged" (the category names are gone; items keep their category-coloured border).
- Tier rows wrap and grow taller instead of scrolling sideways.

NEW IN 0.4.1
- Drag the tabs along the top to reorder categories. The order is saved automatically (columns follow it too).
- The yellow unsorted-count bubbles on tabs are gone (the "Needs sorting (N)" button still shows the count; hover a tab for its numbers).
- The game font is now used for all text the app draws: dropdowns and hover tips are drawn by the app instead of the system.
  (Only the window title bar and system file dialogs stay in the system font.)

0.4.2
- Background is now the game's menu dirt (block/dirt.png from your jar at 25% brightness, tiled 2x pixelated), with dark translucent panels on top. Extracted at import / "Install game font and tabs from Minecraft...". Nothing from Mojang is bundled.

0.4.3
- The game look repairs itself. At start, if the font, tabs, background or buttons are missing from data/ui (for example the data
  folder was copied from another computer or made by an older version), they are rebuilt from your installed Minecraft jar.
  If no installed jar is found, a message offers "Choose jar".
- The background no longer depends on the font being installed, and the panels on top of it are more transparent.

0.4.4
- Background is now the game's real menu background texture (gui/menu_background.png from your jar), not the dirt block.
  It is drawn at the game's size (GUI scale 2), unsmoothed. Jars from before that texture existed fall back to the old
  darkened options background / dirt.
- Buttons are drawn with the game's own button sprites and behave like the options menu: the white outline appears instantly
  on hover or keyboard focus, disabled buttons use the dark sprite with grey text, and clicking plays the game's click sound.
  Active toggles (Merged, View all, Needs sorting) and the main action of a dialog use yellow text.
- The click sound is copied from your Minecraft install (assets folder), so it only works when the jar is in the launcher's
  normal versions folder or Minecraft is installed in the default place. Turn it off in the ... menu > "Button click sound".
- The ... menu entry is now "Install game look from Minecraft..." (font, tabs, background, buttons, sound).
- Windows instructions added above. A .gitignore is included so the project can go on GitHub without node_modules or any
  game-derived files (the data folder is never uploaded).

0.4.5
- Buttons and the creative-style tabs are darker so they match the dark theme (button sprites at 65% brightness, tab sprites
  at 55%; the white hover outline stays white). Existing installs rebuild the look by themselves on the next start.
- The "Sort cards" button is now "Random item" (same feature, same R shortcut).

0.4.6
- Every item now sits in a Minecraft item frame (the game's own item-frame picture, taken from your jar) at 60% opacity and
  full brightness. The frame brightens a little under the mouse.
- Buttons are a bit lighter (80% of the game's brightness, was 65%). Tabs stay at 55%.
- Existing installs pick this up by themselves on the next start (the game look is rebuilt from your jar).

0.4.7
- The item frames now look like a frame placed on a wall (birch-plank border around the leather back, built from the
  item frame's block model and textures in your jar) instead of the item frame's inventory picture.
- As in the game, the item fills the middle two-thirds of the frame. Item tiles in the columns are a little bigger
  (48px instead of 44px) so the frame's pixels stay even.

0.4.8
- Full screen (button in the top bar, or F11): shows your tier list filling the whole screen.
  * It starts on "Board": all the tiers as one list, sized so everything fits without scrolling.
  * "Categories" in its top bar switches to one small tier list per category. "Board" switches back.
  * It shows what you have open: in View all mode, every category; otherwise only the categories whose tabs are on
    (with none on, every category). Only ranked items are shown, not "Not ranked yet".
  * Esc, F11 or "Exit full screen" closes it. Hover an item to see its name. Nothing can be moved in this view.
- All scroll bars now use Minecraft's scroll bar (taken from your jar, like the buttons).

0.4.9
- Full screen now has a plain black background (no game background behind it).
- Checked: the item you pick as a category's tab icon is saved with your progress, and travels with share codes and
  with Export / Restore progress. If the other person's library doesn't have that item, their tab falls back to the
  category's first item.

0.4.10
- Full screen is now its own page: the main screen is hidden completely while it is open (before, it could show through
  behind the full-screen view on some PCs). Closing it brings the main screen back exactly where you left it.

0.4.11
- Armor trim preview. Right-click any armor trim smithing template > "Preview this armor trim...". A window shows a full suit of
  armor (helmet, chestplate, leggings, boots) in 3D. Drag it to turn it, scroll to zoom, double-click to reset, or use the
  Front / Right / Back / Left buttons. You can change the armor type (leather to netherite), the trim pattern (or no trim),
  the trim colour, and switch individual pieces on or off.
- Trim colour from an item: right-click a trim material (iron ingot, copper ingot, gold ingot, diamond, emerald, lapis lazuli,
  netherite ingot, quartz, redstone, amethyst shard, resin brick) > "Preview armor trimmed in ..." opens the same window with that colour.
  Right-click the netherite upgrade template to preview plain netherite armor. Like the game, armor made of the same material
  as its trim uses the darker shade of that colour.
- Music discs. Right-click any music disc > "Listen to this disc...". A small player plays the whole track (Play/Pause, a seek
  bar, volume). The audio is read from your Minecraft install (the launcher's assets folder, same as the button click sound),
  so the disc needs to have been downloaded by running that game version once. Nothing is copied into this app's folder.
- The armor pictures are taken from your jar when you import or install the game look; existing installs rebuild the look
  by themselves on the next start (it needs your Minecraft jar to be in the launcher's versions folder).
- Version numbers: a new feature adds one to the last number (0.4.10 -> 0.4.11); a fix to a version adds a dot (0.4.11.1).
  The first two numbers (0.4) stay until the team decides to move on.

0.4.11.1
- Fixed flickering/speckled colours on the armor preview. Armor pieces that touch (arms against the chestplate, one leg or boot
  against the other) had surfaces at exactly the same depth, so the graphics card kept swapping which one it drew. They now sit a
  hair apart. The preview uses the regular (4-pixel-arm) character shape, not the slim one.

0.4.12
- Decorated pot preview. Right-click any pottery sherd > "Preview a pot with this sherd...". A 3D pot shows that sherd on all four
  sides. Drag to turn it, scroll to zoom, double-click to reset. Pick a different sherd from the list, or tick "A different sherd on
  each side" to choose the front, right, back and left separately.
- Banner preview. Right-click a banner pattern item (creeper, flower, globe, mojang, piglin, skull, flow, guster, field masoned,
  bordure indented) or any coloured banner. A standing banner shows. Choose the banner colour, then add up to 6 patterns, each with
  its own pattern and colour (for example a cyan banner with a black creeper charge). Patterns that have no item in the game
  (stripes, borders, gradients and so on) are in the pattern list too.
- The pot and banner pictures come from your jar with the rest of the game look; existing installs rebuild it on the next start.

0.4.12.1
- Pottery sherds: right-click > "Preview this sherd..." now opens a simple quick look: just the pot with that sherd on all four sides,
  with no dropdowns or buttons. (The armor trim and banner previews stay fully interactive.)

0.4.12.2
- The Front / Right / Back / Left "View" buttons are gone from every preview. Armor trims and banners still turn when you drag
  them (scroll zooms, double-click resets); everything opens in the angled view.
- Banner preview is now three choices only: banner colour, banner pattern (starts on the pattern of the item you right-clicked) and
  pattern colour. The "add a pattern" option and the extra layers are removed.
- Pottery sherd preview has one dropdown again: pick the sherd shown on all four sides. (No separate side-by-side choices.)

0.4.13
- Small previews in the Random item card. When the item is an armor trim template (or a trim material such as an iron ingot, or the
  netherite upgrade template), a pottery sherd, a banner or banner pattern, a small picture appears in the empty space under the item.
  Click anywhere on it to open the same full window you get from right-click, with the pattern, armor, colour and sherd choices.
  Music discs show a "Click to listen" box that opens the player.
- While a preview window is open on top of the Random item card, the card's keys (tier letters, numbers, Space) are ignored, so you
  can't rank an item by accident; Esc closes only the preview.

0.4.14  - Icons in dropdowns + small preview follows your choices
  - Armor trim, pottery sherd and banner pattern dropdowns now show the item's icon next to every name
    (banner patterns with no item, like Border or Stripes, show a small picture of the pattern).
  - The small preview in the Random item card now keeps the armor type and trim colour you picked
    in the full window when you close it.

0.4.14.1 - Fix: removed the accidental armor preview for trim materials
  - Trim materials (Redstone, Gold Ingot, Lapis, etc.) no longer show a preview in the Random item card
    or a "Preview armor trimmed in..." right-click entry. Previews remain for smithing templates, sherds, banners and discs.

1.0.0   - First real release: installable app for Mac, Windows and Linux
  - Fix: the big item picture in the Random item card is now centred above its name.
  - The app can now be packaged as a normal installer (electron-builder). Nothing from Minecraft is bundled;
    each person's own Minecraft jar is still read when they use the app.
  - A packaged app keeps its progress, backups and extracted game files in the per-user app folder:
      Mac:     ~/Library/Application Support/MC Tier List/data
      Windows: %APPDATA%\MC Tier List\data
      Linux:   ~/.config/MC Tier List/data
    (Running from the repo with "npm start" / the start scripts still uses the "data" folder inside the repo.)
  - To move existing progress into the installed app: copy the contents of the repo's "data" folder into the folder above
    (menu "..." > "Open data folder" in the installed app shows where it is), then relaunch.
  - Making a release (done on GitHub, builds all three systems automatically):
      git tag v1.0.0
      git push origin v1.0.0
    Then open the repo's Releases page: the .dmg (Mac, arm64 = Apple Silicon, x64 = Intel), the .exe installer / portable .exe
    (Windows) and the .AppImage (Linux) will be attached after a few minutes.
  - The installers are not code-signed, so: Mac - right-click the app > Open the first time (or run
    xattr -cr "/Applications/MC Tier List.app"); Windows - SmartScreen "More info" > "Run anyway";
    Linux - chmod +x the .AppImage.
  - After pulling this version run "npm install" once (new build tool).

1.0.0.1 - Releases now list only the installers (workflow-only fix; app files still say 1.0.0 because the installer builder needs three-part versions)
  - The release workflow no longer uploads the .blockmap and latest*.yml helper files (they are only used by auto-update,
    which this app does not have).

1.0.1   - Share picture, menu clean-up, click sound always on
  - Share: new "Save whole list as image (PNG)..." button. It saves one picture of every category that has ranked
    items, exactly as your list is right now (categories side by side, up to three columns).
  - Menu: removed "Install game look from Minecraft" (the look still installs itself when you import a jar),
    removed "Save first shown category as image" (a single category can still be saved from its own right-click menu),
    and removed the button click sound switch - the click sound is now always on when the game's sound is available.
  - Menu: "Share or load a code..." is now "Share or load progress...".

1.0.2   - Nicer saved pictures
  - Saved images (whole list and single category) now match the app: the game's dirt background, item frames behind every item,
    the game font with its drop shadow, tier labels with raised edges, and an item count on each category title.
    Without the game look installed they fall back to a clean dark style.

1.0.3   - Whole-list picture is now one merged table
  - "Save whole list as image (PNG)..." now saves everything as ONE big merged list (tiers with the same name are combined across
    categories, like the Merged view). Item frames are plain - the category colour on the frames is only for the editor.
  - Look: dark game-dirt background, a stripe of the tier colours under the title, light lines separating the tiers, game font, item frames around every item.
  - Saving a single category as an image (its right-click menu > Save as image) uses the same look, with that category's own tiers
    and its name as the title.

1.1.0   - A Minecraft world behind the whole app (prototype)
  - The black/tiled-dirt background is replaced by a drawn cross-section of a world, built from your own game's block textures:
      * Top bar and tabs: grass and dirt (the dirt is the Programmer Art pack's, when your launcher has it).
      * Behind the columns: stone, with granite / diorite / andesite patches, a few coal, copper, iron and lapis deposits, and a
        little dirt melting in from above. Nothing touches the dirt or the bottom edge of the stone.
      * Behind the unrated dock: stone mixing into deepslate, then tuff, ore veins (iron, gold, redstone, diamond - diamond and
        redstone only deep down) and finally sculk at the very bottom. It is much taller than the dock and slides as you scroll
        the unrated list, so the end of a long list is the sculk.
  - In the app, all three layers have the same darkness. Layer 2 (behind the columns) has fewer ores than the other layers.
  - Full screen view and saved pictures use ONE continuous world instead (grass/dirt, stone, deepslate, sculk, top to bottom)
    that gets steadily darker from the top to the sculk, behind the tier list.
  - The world is generated the same way every time (fixed seed) and is redrawn when you resize the window.
  - Panels use thin light lines instead of black ones.
  - New app icon (build/icon.icns for Mac, icon.ico for Windows, a set of PNGs for Linux) and a new pixel-art logo in the top-left
    of the window instead of the text. The logo ships in three sizes (40, 80, 120 px tall) so it stays sharp on normal, Retina and
    3x screens. Running from source on a Mac (npm start) shows the new icon in the Dock too.
  - Mac icon fix: the icon now has the usual transparent margin and soft shadow (build/icon.icns, and build/icon-mac.png for npm start), so
    it is the same size as other apps in the Dock and Cmd+Tab. Windows and Linux keep the full-size picture.
  - Sharper 3D icons: blocks, stairs, chests, heads, banners, shields and the other items drawn in 3D are now 128 x 128 pixels instead of 64 x 64
    (flat sprites such as swords and food are unchanged). To redraw your existing icons, use Menu > Import and pick the SAME jar again: it
    refreshes the icons and keeps all your rankings. The size is the OUT setting near the top of the 3D section in lib/jar/render.js.
  - The two source images (icon and logo) are kept in assets/branding/, with a README that has room for the image prompts.
  - The game look is rebuilt once, automatically, at the next start from your installed jar (to copy the extra block textures; older game
    versions without deepslate or sculk simply show stone there).

1.2.0   - Tier lists, paintings, goat horn, and tier name fixes
  - Several tier lists: the new button next to the logo switches lists and can make, rename, duplicate, delete,
    save to a file and load from a file. Loading a file adds a new list; it never overwrites the one you have.
    Your existing progress becomes "My list".
  - Paintings: right-click the Painting item > "See the paintings..." for every painting with its title, artist and size.
    The Random item card shows a small one.
  - Goat horn: right-click it > "Listen to the goat horn..." to pick a call from the dropdown and press Play.
  - The volume of the music disc and goat horn players is remembered.
  - Banner patterns now use the game's own names ("Bend Sinister" instead of "Stripe Downright").
    Plain coloured banners no longer open the banner window; banner pattern items still do.
  - Long tier names get a wider label that wraps between words, also in full screen and saved pictures
    (pictures used to cut names after 8 characters).
  - Tiers can be picked with number keys, and two names starting with the same letter both get a letter.
    Full screen now joins "Good" and "good" like the Merged view does.
  - ... menu > "Remove all items...": everything goes back to Unrated. Categories and tier names stay,
    Done categories are skipped, and Undo works.
  - A brand new list starts with one empty "Favourites" category.
  - Fix: loading a file or code now keeps the Random item number keys.
  - The game look is rebuilt once at the next start (to copy the paintings and banner names).

1.1.1   - Fix: stuck full screen on Windows
  - New item in the ... menu: "Exit full screen (if the window is stuck)". It closes the app's full screen view and puts the window back to a
    normal window (it also lets go of kiosk / always-on-top and a maximized window).
  - Pressing Esc now also takes the window out of full screen if it is still in it a moment later.

1.2.1   - Older Minecraft versions, and a Minecraft version for each tier list  (issues #1 and #2)
  Older versions (issue #1):
  - Menu > Import items from Minecraft now accepts every version from 1.13 to 1.21.3, not only 1.21.4 and newer.
    Those versions have no item definition files, so the app builds the item list from the jar's item models
    (only models that have an English name, so animation frames like compass_05 or bow_pulling_1 are skipped)
    and draws the icons from the same models and textures the game uses.
  - Items the game draws in code have built-in shapes: chests, ender and trapped chests, shulker boxes, beds,
    banners, shields, mob heads and skulls, the conduit and the decorated pot. 1.13 and 1.14 chests use the old
    chest shape that matches their textures. The pictures still come from your jar; only the box sizes are built in.
  - Colours the game keeps in code are read from your jar: potions, splash and lingering potions and tipped arrows,
    and spawn eggs (before 1.21.5 they were one picture in two colours). Leather armour, leather horse armour,
    grass, ferns, leaves, vines, lily pads, firework stars and maps get the game's default colours.
  - Item tags are read from data/minecraft/tags/items (the folder's name before 1.21). Before 1.21 enchantments
    were not data files, so the Enchanted Books come from the language file with a built-in table of top levels.
  - Clearer refusals: a 1.12 (or older) jar, the server jar and a jar that is not the game each get their own
    message saying what to choose instead.
  - The game look (font, tabs, buttons, background) installs from older jars too: before 1.20 the font list is
    font/default.json, and before 1.20.2 the tab and button pictures are cut out of the game's older sprite sheets.
    Armor trim previews work from 1.20 (older folder layout handled); versions without trims still get the pot,
    banner and painting pictures they have.
  - Also fixes, for every version: banners of every colour were drawn white, and potion and tipped arrow liquids
    were drawn black on 26.x jars. On 1.21.4 to 1.21.11 jars the code-drawn items (chests, banners, beds, heads,
    copper golem statues ...) failed and showed the magenta placeholder; they are drawn now.
  - To get the fixes for icons you already imported, import the same jar again (rankings are kept).

  A Minecraft version for each tier list (issue #2):
  - New tier list now asks for a name and a Minecraft version: the versions already in the app (used straight
    away), the versions installed on this computer, or "Choose a jar file...". A version that is not in the app
    yet is imported into the new list (same import window as before). "No items yet" makes the list without one.
  - Every list keeps its own item set. Importing a jar changes only the open list and the lists on the jar's
    version, so a 1.18 list and a 26.x list can sit side by side. The tier list menu shows each list's version.
  - Importing another version into a list moves just that list: the new version's items are compared with the
    list's old ones (NEW badges, removed items, renames you confirm), and lists on the old version stay as they
    are. If another list already uses that version, its items are refreshed and this list joins it.
  - Undo last import works on the open list's version. If that import moved the list to a new version, the list
    goes back to its old version (the undone version's folder is kept in backups/).
  - Share > Load a code opens the code as a NEW tier list on the version the code was made with (it no longer
    replaces the open list). If that version isn't in the app, its jar is imported for the new list; if the
    jar isn't on the computer either, the import window asks for it.
  - Load from file and Duplicate make the new list on the open list's version.
  - Your data moves by itself on the first start: data/library.json, items/ and snapshots/ go into
    data/versions/<your version>/ and every existing list is set to that version. Before anything moves, the
    lists and the library file are copied to data/backups/before-version-libraries-<time>/.
