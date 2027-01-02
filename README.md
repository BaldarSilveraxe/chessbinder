# ChessBinder

**[Launch ChessBinder](https://baldarsilveraxe.github.io/chessbinder/)** · [Download the offline editions and samples](https://github.com/BaldarSilveraxe/chessbinder/releases/latest)

Study an annotated game, record your own analysis, and turn the positions you care about into a printable lesson. All three tools run in your browser.

![ChessBinder home with the three tools](docs/screenshots/home.png)

## [ChessViewer](https://baldarsilveraxe.github.io/chessbinder/#viewer)

Open a PGN or a ChessBinder study. Follow the moves with the arrow keys, explore a side line and open its diagrams without losing your place.

![ChessViewer displaying the London System and a nested variation](docs/screenshots/viewer.png)

## [ChessAnnotator](https://baldarsilveraxe.github.io/chessbinder/#annotator)

Record your analysis before or after a move. Add variations, evaluations and diagrams, then send a position or the whole game to ChessMarkdown.

![ChessAnnotator showing the board, move tree and comment editor side by side](docs/screenshots/annotator.png)

## [ChessMarkdown](https://baldarsilveraxe.github.io/chessbinder/#markdown)

Start with a two-page London System lesson. Edit the source beside a print preview, click a diagram to change it, and use Print to save a PDF.

![ChessMarkdown with the sample source and first printed page](docs/screenshots/markdown.png)

- **File → Load Example** restores the example.
- **Help → User Guide** opens the complete guide without touching your draft. **Open Editable Copy** loads it in the editor.
- **Options → Manual Preview** lets you refresh with **Update Preview**. Automatic preview waits 250, 500, 800 or 1,200 ms after typing, increasing at 5,000, 20,000 and 50,000 characters. Autosave runs independently.

## File menus

Choose **Open** to resume work, **Import** to bring in another format, **Save** to keep editable work and **Export** to publish or share. Section headings group the commands within File.

| File section | ChessAnnotator | ChessViewer | ChessMarkdown |
| --- | --- | --- | --- |
| New | New Study | — | New Document |
| Open | Open Study (.cbpgn), Open Recent | Open Study (.cbpgn), Open Recent | Open Document (.cbmd), Open Recent |
| Import | Import PGN (.pgn), Paste PGN, Append PGN (.pgn) | Import PGN (.pgn), Paste PGN | Import PGN (.pgn), Import Study (.cbpgn) |
| Save | Save Study (.cbpgn), Save As, Download Copy | — | Save Document (.cbmd), Save As, Download Copy |
| Export | ChessBinder Markdown (.cbmd), Annotated PGN (.pgn), Raw PGN (.pgn), Print / PDF (.pdf) | — | Print / PDF (.pdf) |
| Other | Load Example, Recovery Backups, Download Latest Backup | Load Example, Clear Session | Load Example |

In ChessAnnotator, **Import PGN** replaces the collection. Choose **Append PGN** to keep your games and add more. The **Game** menu contains **Add Game**, **Remove Game** and **Edit Headers**. Both PGN exports offer the current game or all games. **Print / PDF** prints the current game or the entire Markdown document. Select Save as PDF in your browser’s print dialog to create a PDF.

ChessViewer is read-only. **Load Example** switches to the sample game. **Clear Session** also removes the saved game and reading position from this browser.

## Which file should I save?

| File | Where to use it | What it keeps |
| --- | --- | --- |
| **ChessBinder PGN study (.cbpgn)** | Save and reopen in ChessAnnotator. Open in ChessViewer. | All games, comments, variations, NAGs, diagrams, continuations, selections and study settings |
| **ChessBinder Markdown document (.cbmd)** | Save and reopen in ChessMarkdown. Export from ChessAnnotator. | Editable Markdown source, diagrams and page layout |
| **Portable Game Notation (.pgn)** | Import in ChessAnnotator or ChessViewer. Export raw or annotated PGN. | Played moves and headers. Annotated PGN also includes comments, NAGs and variations. Neither PGN export includes post-game continuations. |
| **PDF** | Export from either editor using the browser print dialog. | Finished pages for reading or printing |

### Local files and folders

On supported desktop browsers such as Chrome and Edge, use the hosted site for native file dialogs. Other browsers and some offline contexts use ordinary file inputs and downloads. Commands that require unavailable picker APIs are hidden.

1. **Options → Working Folder** sets a preferred starting folder for pickers across all three tools. Select a dedicated chess folder. The browser can override the starting location. Change or forget the folder here at any time.
2. **File → Open Study** or **Open Document** opens an editable .cbpgn or .cbmd file. **Save** (Ctrl/⌘+S) updates that file after you grant permission. A new study, an imported PGN, a legacy file or a restored browser draft needs a destination on first save. Opening a study in Viewer never gives it an editor save target.
3. **Save As** (Ctrl/⌘+Shift+S) lets you choose a name and location, then directs subsequent saves there. Keep the indicated extension. Canceling keeps the previous target. **Download Copy** and Annotator exports leave it unchanged. Imports into an existing lesson and appended games become part of that file on your next save.
4. **File → Open Recent** lists compatible entries from the last ten files opened, imported or saved across the three tools. Actions labeled Import follow the normal import rules. **Clear Recent Files** clears the shared list. Forgetting the working folder and clearing recent files are independent and leave files on disk.

The browser stores folder and file references in IndexedDB on this device. It may ask for permission again. Site data, including local recovery drafts, can be lost if you clear browser storage. No cloud account is required. Only explicit saves write your editable files. If a file changed externally, choose **Save As** with a new name to preserve both versions. If access is denied, use **Download Copy**. Browser autosave remains separate.

In ChessMarkdown, **File → Import Study** or **File → Import PGN** appends every game as publishing text, with page breaks between games. It replaces an untouched example or an empty document. ChessAnnotator’s **File → ChessBinder Markdown** converts only the current game. Neither conversion changes the study.

Older .chesspgn.md studies and legacy .cbpgn or .json study files still open. Ordinary .md and .txt documents open in ChessMarkdown. Both native formats are plain text. The .cbpgn study retains the original fenced ChessPGNMarkdown format. You can keep existing filenames until your next save.

### Opening and importing safely

Each command checks the selected file even if you choose “All files” in the picker. **Open Study** expects a study. **Open Document** replaces a lesson with a document and never appends games. To add games in ChessMarkdown, use **Import Study** or **Import PGN**. A wrong format or failed import leaves your current work in place. For example, a .chesspgn.md file is a legacy study, so use **Import Study** in ChessMarkdown.

ChessBinder tries UTF-8 first. For .pgn and .txt files with invalid UTF-8, it tries Windows-1252, which covers common Western European names such as Müller. A notice identifies this fallback. Check the names before saving, especially for other writing systems. For a different encoding, convert the original to UTF-8 first. Downloads use UTF-8.

A brief message confirms opening, importing, appending or starting a download. For a parsing error, **Show details** reveals the original error. Check the game number and move before editing the original file.

File imports accept up to 20 MB. Game collections support up to 1,000 games and 2 MB of PGN per game. Browser draft storage may fill sooner. Save a copy to disk if autosave reports a problem.

## Offline downloads

Choose an asset from the [latest release](https://github.com/BaldarSilveraxe/chessbinder/releases/latest). Save HTML files locally and open them in a modern browser. No installation is needed.

| File | What it contains |
| --- | --- |
| [ChessBinder.html](https://github.com/BaldarSilveraxe/chessbinder/releases/latest/download/ChessBinder.html) | All three tools in one file |
| [ChessViewer.html](https://github.com/BaldarSilveraxe/chessbinder/releases/latest/download/ChessViewer.html) | The standalone reader |
| [ChessBinder-Samples.zip](https://github.com/BaldarSilveraxe/chessbinder/releases/latest/download/ChessBinder-Samples.zip) | London System examples in three formats |

Unzip the examples first. Open `London.pgn` in a PGN reader, `London.cbpgn` in ChessViewer or ChessAnnotator to keep diagram markers, and `London.cbmd` in ChessMarkdown. The sample game is an opening study. The full guide is included in ChessBinder.

## Running the source locally

Serve the repository root as a static website. No build is required for the checked-in version. To run locally with Python 3, use `python -m http.server 8000 --bind 127.0.0.1` from this folder and visit [ChessBinder](http://127.0.0.1:8000/). On Windows, use `py` if needed.

Bookmark `index.html#viewer`, `index.html#markdown` or `index.html#annotator`. Both editor pages also work independently. Use the main page for transfers. See [About](about.html) for publishing credits. Opening the multi-file edition with a file URL does not support the required access between frames.

Save important games and drafts to files. Autosave uses browser storage shared by the editors. Drafts may be unavailable when switching between the hosted and offline editions.

## Sending games and diagrams

In ChessAnnotator, choose **Append Game to ChessMarkdown** or **Append Diagram to ChessMarkdown**. Sending replaces an empty document or the unchanged starter lesson or built-in guide. If you edited the guide or opened your own draft, the material goes at the end and the existing layout stays in effect. The preview scrolls to the inserted block. Use Undo in the editor to reverse the transfer.

## Had the game continued…

ChessAnnotator automatically marks the last mainline move when importing a completed game. Select a mainline move and choose **Annotations → Result** to set or move the marker. Choose it again on the marked move to remove it. Edit the outcome in **File → Edit game headers**. An unfinished game displays `*`.

Play on from the marked position to add analysis. The heading appears only when there are further moves. Continue annotating, adding diagrams or exploring alternatives as usual. In ChessViewer, End stops at the result when approaching from the played game. Step forward to enter the continuation.

Save **ChessBinder PGN study (.cbpgn)** to keep everything together. Both raw and annotated PGN stop at the result, including the PGN block inside a project. The project stores the continuation separately with its starting FEN. ChessMarkdown and print include it as an indented line with variation diagram references. Removing the marker makes those moves part of PGN again. Use version 1.2.0 or newer to edit projects containing continuations.

## ChessAnnotator workspace

**Annotate** opens by default. On desktop the board, move tree and comment editor share the full width. Narrow screens stack the panels. Switch views with the tabs below the menu or use the arrow keys, Home and End while a tab has focus.

- **Preview** renders the current game for publishing.
- **CBPGN Source** shows the complete read-only study saved by Save Study, including all games and diagram markers.
- **Annotated PGN** includes comments, annotations and variations. **Raw PGN** shows the mainline without annotations. Both offer current-game and all-games output for collections.

Use **Copy** or **Export** for publishing Markdown (.cbmd). Switching tabs keeps your place and lets engine review continue.

## Hint

In ChessAnnotator, enable **Options → Engine → Show critical move indicators**. Select the move beside a ◇ to enable **Hint ↩** next to the selected move above the comment editor. The diamond itself stays passive. The evaluation bar can stay off.

Click **Hint ↩** to step back one move within the same line and see one or two piece types. The caption names the move to reconsider. That exact move is excluded, but the same piece may have a good alternative. Click the clue to hide it or cancel the search. This leaves you at the earlier position. Navigating also clears the clue.

The hint search runs locally on demand. Stockfish searches at depth 18. Each suggested move must improve on the played move by at least 0.20 pawns and be within 0.30 pawns of the best move. If the played move falls outside the top six, Stockfish scores it separately. You may see “No clear improvement” if the hint search disagrees with the review. The hint shows up to two distinct piece types. The order is random and stays stable for that position. A single icon can represent several moves. It does not tell you which piece to move or where to move it.

When the best score is a forced mate for either side, only lines with the same signed mate distance qualify. Castling shows a king and promotion shows a pawn. With one legal move the button says **One move**. Finished positions disable Hint. Hints never change the game or its exports.

## Board analysis

In ChessAnnotator, choose **Options → Board Analysis**. Enable any combination for White and Black. Yellow rings skip pawns by default. Select **Include pawns in unprotected pieces** to show them for each side with Unprotected pieces enabled. Pawns always count as attackers and defenders and remain eligible for orange and red rings. **Clear All** resets all seven checkboxes. These controls work without Stockfish.

| Ring | What to check |
| --- | --- |
| Yellow · Unprotected | No friendly piece defends the piece, even if nobody attacks it. |
| Orange · Under-defended | More enemies attack than friends defend, including an attacked piece with no defenders. |
| Red · Potentially overloaded | This piece is the only defender of at least two attacked friendly pieces. |

Red takes priority over orange, then yellow, among enabled options. Pawns count. Kings count as attackers and defenders but never receive rings. Pinned pieces count geometrically. Check exchanges and tactics yourself. A red ring alone does not prove an overload.

In **Options → Engine**, enable **Show evaluation bar** independently of the critical move diamonds. The optional floating symbol shows the same assessment as ChessViewer, without numbers or suggested moves. Both the bar and board rings start off. Settings stay in the browser. The display updates on moves, variations and flips, and stays out of study files, PGN, lessons and printed diagrams.

## Critical move review

Use **Options → Engine** in ChessAnnotator for completed games and study. Automatic analysis starts only when enabled. Review is off by default. A neutral ◇ marks a move worth checking. The diamond is a passive indicator with no tooltip, score or click action. The engine never adds NAGs, displays best moves or changes exports.

- Default threshold of 0.50 pawns for either player. Choose 0.25, 0.50, 0.75, 1.00, 1.50 or 2.00. The threshold is inclusive.
- Mainline only by default. All lines includes nested variations. Current variation follows the selected branch from its first alternate move through its continuation. Select a nested alternative to switch to it.
- Preferences stay in browser storage. Evaluations stay in memory per game node. Changing sensitivity reuses results. Switching off stops the worker and clears the display.
- Stockfish 19 Lite compares the position before each move with the resulting position from the mover's perspective. Both tools offer Quick (12/15), Standard (18/20, default) and Deep (20/22) under Review depth. The first depth screens each move. The second checks every candidate, losses up to 0.20 pawns below the chosen threshold and potential mate transitions. Only the deeper result can produce a diamond. If the played move matches Stockfish’s first choice at that confirmation depth, both tools suppress the diamond regardless of the apparent score change. Progress counts individual moves by either player. The live bar in both tools stays at depth 12. Missed or allowed forced mates are flagged separately at any threshold.
- A progress bar above the notation tracks reviewed moves. The final count fades after a few seconds unless a search was skipped. Each tool runs its live meter separately from diamond review. Each new position search starts with cleared Stockfish history so navigation and variation order do not affect the result. The standard starting board displays = at 50/50 immediately. Custom starting positions use the engine.
- Estimates can change with deeper search. Each evaluation starts from FEN, so earlier repetitions are unavailable. Reviewing a large game or every variation can take time and battery power.

The hosted site loads a local worker from `vendor/stockfish/`. The portable build embeds both engine files. No games or positions are sent to a remote analysis service.

## Opening recognition

ChessAnnotator has two independent settings under **Options**, both off by default and saved with your workspace.

- **Show opening names in comments** shows the ECO code and opening name after a move in the move tree and the After panel. The generated line is separate from your typing.
- **Include opening names in exports** adds those lines to annotated PGN, ChessMarkdown, its preview, transfers of complete games, and print/PDF. It leaves raw PGN, project annotations and imported headers alone. Exported comments become ordinary text if you import the published file again.

The lookup uses the board, side to move, castling rights and legal en passant target. It follows the selected variation. Unrecognized positions get no extra comment, and an unchanged name and code are not repeated. Use Copy FEN to look up master games elsewhere.

### Optional database refresh

The checked-in [snapshot](src/openings.json) contains the source repository, commit, retrieval date and CC0 license for the [Lichess opening data](https://github.com/lichess-org/chess-openings). The snapshot and prebuilt browser bundle work independently of the upstream repository. No update is scheduled or required.

To refresh manually, install dependencies with `npm ci`, choose a full 40-character commit SHA from the upstream repository, then run the following commands from the repository root.

```sh
npm run update-openings -- <commit-sha>
npm run build
npm test
npm run test:browser
```

Replace the placeholder with the SHA. For an existing checkout of that revision, append the directory containing a.tsv through e.tsv to the first command. The script replays and validates all five volumes before replacing the snapshot. Review and commit the snapshot and js/chessannotator.js together. The ordinary build only reads local data.

## Keyboard controls and PGN support

- Imported clock, elapsed time, engine evaluation and drawing tags stay in annotated PGN and project files. The reader, editor comments and published lessons hide the tag text. Both boards and published diagrams show colored arrows (`[%cal]`) and circles (`[%csl]`).

- Tab into the board, move with the arrow keys, and use Enter or Space to select a piece and its destination. Escape clears the selection. Tab leaves the board.
- In the move tree, use Left and Right to step through moves and Home or End to reach the start or end of the line.
- Choose promotion with the piece buttons or Q, R, B or N. Escape cancels.
- Standard chess games can start from a valid FEN with the From Position variant tag. Chess960 is unsupported.
- Both annotation menus include the four additional compensation assessments ($42, $43, $46 and $47) and the extended equivalent-alternative annotation ($144).

## Large collections and recovery

Ordinary edits keep a history entry for the affected game. Undo follows the edit back to that game even after you switch games. Adding, removing, opening, importing or restoring games uses a full collection checkpoint. Those operations can still take longer on large collections. History is bounded and does not survive a reload.

Autosave reuses unchanged game data and writes a complete project in the existing storage format. Browser quotas still apply. Save a .cbpgn study to keep a separate copy, especially before opening a large collection.

Under **File → Recovery Backups**, review backup dates and sizes, download a copy, restore a validated project, or delete an older backup after confirmation. These are recovery copies from storage conflicts and failed restores, not a revision history. The newest copy and any backup protecting an active recovery are locked against deletion. Cleanup is manual. The storage figure estimates local storage used across the current origin, including other apps on the same host.

If autosave is paused, restoring a backup does not authorize replacing the protected draft. Review the restored collection, save a copy, then use the recovery panel to resume autosave. Damaged backups remain available for download.

## Build the offline edition

Install Node.js 24 with npm. Run these commands from the repository root.

```sh
npm ci
npm run build
```

Open `dist/ChessBinder.html` directly in a browser. It embeds ChessViewer, both editors, artwork, styles and Markdown-it. External images in your own documents may still require a network connection. The build regenerates all three browser bundles under `js/` and `src/shared/artwork.mjs`. Commit these files together with changes to its source. Keep `dist/` and `node_modules/` out of Git.

The build also creates `dist/ChessViewer.html` and the three files in `dist/samples/`. Run `zip -j dist/ChessBinder-Samples.zip dist/samples/London.*` to package them.

## Publishing releases

The build uses the suite version from `package.json` for all three tools, the Markdown guide and About. A change to that version on `main` triggers publication after the full checks pass. The workflow also accepts matching `vX.Y.Z` tags. It skips existing releases. Pull requests only build and test the downloads.

## Where to make changes

| Path | Responsibility |
| --- | --- |
| index.html and js/navigation.js | Home page, frame lifetime, editor switching and transfers |
| src/shared/annotations.mjs and css/annotations.css | Shared NAG definitions, drawing paths, dropdown and shortcuts |
| assets/cburnett/ | Shared SVG piece paths |
| chessmarkdown.html, src/markdown/editor.mjs and guide.mjs and css/chessmarkdown.css | Markdown editing, diagrams and pagination |
| chessannotator.html and css/chessannotator.css | Annotator markup and styles |
| src/ui.mjs | Annotator entry point, controls and editor state |
| src/pgn-parser.mjs and src/pgn-serializer.mjs | PGN import and export |
| src/formats.mjs, src/limits.mjs | Shared file detection, import limits and study conversion |
| src/game-tree.mjs, src/markers.mjs and src/project.mjs | Move trees, diagrams and project files |
| src/chessmarkdown.mjs and src/shared/renderer.mjs | Publishing output and preview |
| src/history.mjs | History and autosave serialization cache |
| src/storage.mjs and src/recovery.mjs | Autosave conflict protection and backup management |
| src/local-files.mjs | Native pickers, safe writes, working folder and recent files |
| src/export.mjs and src/constants.mjs | Printing, downloads and defaults |
| src/engine.mjs, src/evaluator.mjs, src/viewer-engine.mjs and src/review.mjs | Local UCI worker, score comparison, scope and review controls |
| src/viewer-session.mjs | Viewer-only collection and reading position storage |
| build.mjs | Bundling and offline packaging |

The editors import shared modules directly. Board and move tree views live in src/board.mjs and src/tree-view.mjs. ChessAnnotator calls `parent.appendStudy`. The shell confirms the request, loads ChessMarkdown if necessary and calls its `appendStudyText` function. An unavailable editor produces a warning. The shell retains open frames so switching tools preserves active work.

## Performance measurements

Run `npm run benchmark` for warm autosave serialization and single-game history restoration on 50, 200, 500 and 1,000 synthetic 40-move games. Run `npm run benchmark:full` for whole-collection serialization and restoration with the current parser. The timings exclude DOM rendering and browser storage I/O. Machine performance and game complexity affect the results.

## Tests

```sh
npm test
npx playwright install chromium
npm run test:browser
```

Run the build first. The model tests cover PGN round trips, collections, project markers, storage and printing. The browser harness loads tests/markdown-checks.js into a separate test-only page. Production editors contain no self-test runner. Chromium checks then exercise navigation, transfers, PGN import and export, narrow displays and transfer failure in both editions. CI also checks that the tracked bundle is current.

Use descriptive commit subjects such as “Keep Markdown status visible on narrow screens” or “Test PGN variations through import and export”.

## Licensing

See [LICENSE.md](LICENSE.md) and [third-party notices](THIRD_PARTY_LICENSES.txt). ChessBinder is a free hobby project. Original code and documentation are MIT licensed, without warranty. User writing stays with its authors. Third-party content has separate terms.

ChessBinder uses original Cburnett SVGs from Wikimedia Commons under the BSD 3-Clause option. The build extracts their drawing elements for inline rendering. See the source links in the notices above. Keep [the complete artwork notice](assets/cburnett/LICENSE.txt) with redistributed diagrams. For books and PDFs, copy the notice from About into your credits or accompanying materials. Browser printing does not automatically add a credits page.


### Stockfish 19 Lite

The separate engine is distributed under [GPLv3](vendor/stockfish/Copying.txt). [Corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) · [Source archive](https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.2.tar.gz) · [Network](https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d). Retain the license, notices and access to matching source when redistributing. The two engine files are copied from the bin directory of the stockfish 19.0.2 npm package. The portable edition uses the adapter in src/engine.mjs to load the same WebAssembly without a server.

## ChessViewer

**Options → Reading → Show opening names in move list** adds italic ECO labels after moves, including variations. A .cbpgn study uses the saved display preference on import. A Viewer override follows the saved session without editing the file. Plain PGNs start with inline labels off until enabled. The header still identifies the opening. Hide annotations hides both.

Choose ChessViewer in the navigation or open `chessviewer.html` directly. The build also creates `dist/ChessViewer.html` for offline reading.

ChessViewer remembers the last imported PGN or project and the selected game, move, orientation and collapsed variations. This local IndexedDB session is separate from editor drafts. On shared devices use **File → Clear Session** before leaving. It returns to the example without changing preferences. Keep your original files, since browser storage may be unavailable or cleared.

Both reviewers use the same local evaluator. If a position times out, the worker restarts for the next search. Comparisons requiring that score are skipped. A fresh review can retry them.

Use **File → Open Study**, **File → Import PGN** or **File → Paste PGN**. **Options** opens the viewer settings. The fullscreen button is at the right end of the toolbar. Use Left and Right to step through moves, Home to start over and End to reach the end of the current line. Click a move to enter a variation. At its end, press Right once to show the return cue and again to return to the move it replaced. Left dismisses the cue. Click ↩ in the notation to return immediately. Nested variations return one level at a time. Left retraces your steps. Diagram references open independently of the replay board. The hosted viewer can send a copy of the current game to ChessAnnotator through its standard file-open confirmation. The offline viewer downloads that copy instead.

Options are local to the reader. The six board badges show move annotations supplied by the author. Optional Stockfish analysis is off initially. Enable the evaluation bar and review diamonds independently. The optional floating symbol uses completed scores from White’s perspective. Equal covers 0–35 centipawns, slight advantage 36–100, clear advantage 101–299, and decisive advantage 300 or more or forced mate. Diamonds include side lines and use a default loss threshold of half a pawn. Hide annotations also suspends analysis. No game edits or engine scores are saved by the reader.
