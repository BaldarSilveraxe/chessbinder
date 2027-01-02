import { localFiles } from "./local-files.mjs";
import { fileError, notifyFile } from "./file-feedback.mjs";
import "./file-menu.mjs";
import { loadGames, readFile, pgnFiles, studyFiles } from "./formats.mjs";
import { visibleComment, editComment } from "./shared/pgn-comments.mjs";
import { createReview } from "./review.mjs";
import { assignDiagramNumbers } from "./shared/diagram-links.mjs";
import { openingNote } from "./openings.mjs";
import { treeLine, markerButton, commentLink } from "./tree-view.mjs";
import { hintControl } from "./hint.mjs";
import { analysisControls } from "./analysis-controls.mjs";
import { boardMarkup } from "./board.mjs";
import { quick, fill } from "./shared/annotations.mjs";
if (window === window.top)
  document
    .querySelectorAll('[data-action^="send-"]')
    .forEach((button) => button.remove());
import { showBackups } from "./recovery.mjs";
import {
  gameEntry,
  restoreGame,
  pushHistory,
  SnapshotCache,
} from "./history.mjs";
import { Chess } from "chess.js";
import {
  START,
  MAX_COLLECTION_GAMES,
  RESULTS,
  DEFAULT_TAGS,
  EXAMPLE,
  DEFAULT_OPTIONS,
} from "./constants.mjs";
import {
  node,
  moveName,
  turnCaption,
  walk,
  mainline,
  markedResult, isContinuation, outcome,
  lastFrom,
} from "./game-tree.mjs";
import {
  parsePGN,
  parsePGNCollection,
  validateVariant,
  headerRead,
} from "./pgn-parser.mjs";
import {
  tagText,
  annotatedPGN as serializeAnnotated,
  rawPGN as serializeRaw,
} from "./pgn-serializer.mjs";
import { validatedMarker } from "./markers.mjs";
import {
  fence,
  diagramBlock,
  publishMoves,
  markdownParts as buildParts,
  markdown as buildMarkdown,
} from "./chessmarkdown.mjs";
import {
  collectionProjectData as makeProject,
  collectionPGN,
  gameState,
  projectMarkdown as buildProjectMarkdown,
  validateCollection,
} from "./project.mjs";
import {
  alpha,
  SHAPES,
  esc,
  diagram,
  NAG_META,
  nagSymbol,
  movesFence,
  gameFence,
  applyFigurineNotation,
} from "./shared/renderer.mjs";
import { AutosaveStore } from "./storage.mjs";
import {
  safeFilename,
  downloadFile,
  copyText,
  printWithTitle,
} from "./export.mjs";

const $ = (id) => document.getElementById(id);
const updateHint = hintControl($("hint"), $("hint-result"), $("hint-message"), $("hint-context"), choose);
const review = createReview($, updateHint);
const analyze = analysisControls($, renderBoard);
let games = [],
  activeGame = 0,
  pgnScope = "current",
  root,
  selected,
  tags,
  orientation = "white",
  picked = null,
  filename = "example",
  undo = [],
  redo = [],
  previewMode = "annotate",
  commentMode = "after",
  diagramNode = null,
  options = { ...DEFAULT_OPTIONS };
function status(s, error = false) {
  $("status").textContent = s;
  $("status").classList.toggle("error", error);
}
function error(e) {
  status(e.message || String(e), true);
}
function currentChess(n = selected) {
  return new Chess(n.fen);
}
// Only publishing actions opt in. Autosave, undo and project files use the
// original tree and the serializer's default (no generated annotations).
function exportNote() {
  return options.exportOpenings ? openingNote : undefined;
}
function annotatedPGN() {
  return serializeAnnotated(root, tags, exportNote());
}
function rawPGN() {
  return serializeRaw(root, tags);
}
function movetext() {
  return publishMoves(root, tags, options);
}
function markdownParts() {
  return buildParts(root, tags, options);
}
function markdown() {
  return buildMarkdown(root, tags, options);
}
// The existing editor aliases point at the active game's live tree. Capture
// changes to the aliases (headers, selected move, board orientation) before
// switching games or serializing the collection.
function captureActive() {
  if (games[activeGame]) {
    cache.invalidate(games[activeGame]);
    Object.assign(games[activeGame], {
      root,
      tags,
      selected,
      orientation,
    });
  }
}
function allPGN(raw = false) {
  captureActive();
  return collectionPGN(games, raw, exportNote());
}
function projectData() {
  captureActive();
  return makeProject({ games, activeGame, options, filename });
}
function projectMarkdown() {
  return buildProjectMarkdown(projectData());
}
const cache = new SnapshotCache();
function snapshot() {
  captureActive();
  return cache.snapshot({ games, activeGame, options, filename });
}
const RENDER_DELAY = 180;
const SAVE_DELAY = 550;
const MAX_SAVE_DELAY = 2000;
let renderTimer = null,
  saveTimer = null,
  maxSaveTimer = null,
  renderPending = false,
  savePending = false;
let previewValid = false;
const autosave = new AutosaveStore({ onChange: showAutosave });
function showAutosave(state) {
  const el = $("autosave-status"),
    labels = {
      initial: "Starting…",
      saved: "Autosaved",
      unsaved: "Unsaved changes",
      failed: "Autosave failed",
      recovery: "Recovery required",
    };
  el.textContent = labels[state.mode] || "Unsaved changes";
  el.dataset.state = state.mode;
  el.title =
    state.reason ||
    (state.savedAt
      ? "Saved in browser at " + new Date(state.savedAt).toLocaleTimeString()
      : "Browser autosave");
  $("retry-autosave").hidden = state.mode !== "failed";
  const visible = state.mode === "recovery" || state.mode === "failed";
  $("recovery-panel").hidden = !visible;
  $("recovery-panel").classList.toggle(
    "storage-error",
    state.mode === "failed",
  );
  $("recovery-message").textContent =
    state.reason +
    (state.mode === "recovery"
      ? " The existing autosave has not been overwritten. " +
        (state.backupKey
          ? "A separate browser recovery backup was made."
          : "No separate browser backup could be made; download the original recovery data before replacing it.")
      : "");
  $("download-recovery").hidden = !state.hasRecovery;
  $("resume-autosave").hidden = !state.blocked || state.accessUnknown;
}
function queueAutosave() {
  autosave.markDirty();
  savePending = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => flushAutosave(), SAVE_DELAY);
  if (!maxSaveTimer)
    maxSaveTimer = setTimeout(() => flushAutosave(), MAX_SAVE_DELAY);
}
function stopSaveTimers() {
  clearTimeout(saveTimer);
  clearTimeout(maxSaveTimer);
  saveTimer = maxSaveTimer = null;
}
function flushAutosave(force = false) {
  stopSaveTimers();
  if (!root || (!savePending && !force)) return !autosave.dirty;
  savePending = false;
  if (autosave.blocked) return false;
  try {
    return autosave.save(snapshot());
  } catch (e) {
    autosave.dirty = true;
    autosave.notify(
      "failed",
      "Could not serialize the autosave: " +
        (e.message || e) +
        ". Save the study manually if possible.",
    );
    return false;
  }
}
function queueCommentRender() {
  renderPending = true;
  clearTimeout(renderTimer);
  renderTimer = setTimeout(flushCommentRender, RENDER_DELAY);
}
function flushCommentRender() {
  clearTimeout(renderTimer);
  renderTimer = null;
  if (!renderPending) return;
  renderPending = false;
  renderTree();
  renderOutputs();
}
function flushPending() {
  flushCommentRender();
  flushAutosave();
}
function archiveDownload() {
  if (autosave.recoveryRaw === null) {
    status("No recovery data is currently available.", true);
    return;
  }
  downloadFile(
    autosave.recoveryRaw,
    "chesspgn-recovery-" + new Date().toISOString().slice(0, 10) + ".json",
    "application/json",
  );
  status(
    "Recovery data download started. Keep this file before replacing the saved study.",
  );
}
function downloadLastRecovery() {
  try {
    const latest = autosave.recoveryInventory().items[0];
    if (!latest) {
      status("No browser recovery backup was found.");
      return;
    }
    downloadFile(
      autosave.readBackup(latest),
      "chesspgn-recovery-backup.json",
      "application/json",
    );
    status("Recovery backup download started.");
  } catch (e) {
    error(e);
  }
}
function resumeAutosave() {
  const state = autosave.state();
  const msg = state.backupKey
    ? "A separate recovery backup exists. Replace the previous autosave with the current game and resume autosave?"
    : state.hasRecovery
      ? "No separate browser backup is available. Have you downloaded the recovery data? Confirm only if it is safe to replace the original autosave with the current game."
      : "Replace the previous browser autosave with the current game and resume autosave?";
  if (!confirm(msg)) return;
  stopSaveTimers();
  savePending = false;
  autosave.resume(snapshot(), { allowUnbacked: !state.backupKey });
  if (autosave.mode === "saved") status("Autosave resumed.");
}
function activateGame(index) {
  activeGame = index;
  const g = games[index];
  ({ root, tags, selected, orientation } = g);
  picked = null;
  diagramNode = null;
}
function restore(data, restored = validateCollection(data)) { // validate EVERY game before changing state
  files.forget();
  games = restored.games;
  activateGame(restored.activeGame);
  if (games.length === 1) pgnScope = "current";
  options = { ...DEFAULT_OPTIONS };
  for (const k of Object.keys(options))
    if (typeof data.options?.[k] === "boolean") options[k] = data.options[k];
  filename = typeof data.filename === "string" ? data.filename : "game";
  syncOptions();
}
function historyEntry(index) {
  if (index === null) return { index: null, raw: snapshot() };
  captureActive();
  return gameEntry({ games }, index);
}
// Null denotes a change to collection membership or order.
function beginChange(index = activeGame) {
  pushHistory(undo, historyEntry(index));
  redo = [];
}
function stepHistory(from, to) {
  if (!from.length) return;
  const entry = from.at(-1);
  const inverse = historyEntry(entry.index);
  // Validate before changing the model or consuming the undo step.
  if (entry.index === null) restore(JSON.parse(entry.raw));
  else {
    games[entry.index] = restoreGame(entry);
    activateGame(entry.index);
  }
  from.pop();
  pushHistory(to, inverse);
  changed(from === undo ? "Undo." : "Redo.");
}
function changed(message) {
  renderPending = false;
  clearTimeout(renderTimer);
  renderTimer = null;
  render();
  queueAutosave();
  status(message);
}
function replaceGames(parsed, name) {
  files.forget();
  games = parsed.map((p) => gameState(p));
  pgnScope = "current";
  filename = name || "game";
  activateGame(0);
}
function loadPGN(input, name) {
  replaceGames(parsePGNCollection(input), name);
}
function checkAppend(count) {
  if (games.length + count > MAX_COLLECTION_GAMES)
    throw Error(
      "Collections are limited to " + MAX_COLLECTION_GAMES + " games.",
    );
}
function appendGames(parsed) {
  checkAppend(parsed.length);
  captureActive();
  const first = games.length;
  games.push(...parsed.map((p) => gameState(p)));
  activateGame(first);
}
function switchGame(index) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= games.length ||
    index === activeGame
  )
    return;
  flushPending();
  captureActive();
  activateGame(index);
  tabScroll.clear();
  render();
  $("output-text").scrollTop = $("preview-scroll").scrollTop = 0;
  queueAutosave();
  status("Game " + (activeGame + 1) + " of " + games.length + ".");
}
function choose(n) {
  flushCommentRender();
  selected = n;
  picked = null;
  renderSelection();
  queueAutosave();
}
let boardCursor = "e2";
const promotions = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };
const promotionDialog = $("promotion");
function askPromotion(square, color) {
  const choices = $("promotion-choices");
  choices.replaceChildren();
  for (const [piece, name] of Object.entries(promotions)) {
    const button = document.createElement("button");
    button.dataset.piece = piece;
    const artwork = SHAPES[color === "w" ? piece.toUpperCase() : piece];
    button.innerHTML =
      '<svg viewBox="0 0 45 45" aria-hidden="true">' +
      artwork +
      "</svg>" +
      name +
      " (" +
      piece.toUpperCase() +
      ")";
    button.onclick = () => promotionDialog.close(piece);
    choices.append(button);
  }
  promotionDialog.returnValue = "";
  promotionDialog.onclose = () => {
    const piece = promotionDialog.returnValue;
    if (Object.hasOwn(promotions, piece))
      guarded(() => boardSquare(square, piece));
    else {
      picked = null;
      renderBoard();
      status("Promotion cancelled.");
    }
    focusSquare(square);
  };
  promotionDialog.showModal();
  choices.firstElementChild.focus();
}
$("cancel-promotion").onclick = () => promotionDialog.close("");
promotionDialog.onkeydown = (e) => {
  const piece = e.key.toLowerCase();
  if (
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    Object.hasOwn(promotions, piece)
  ) {
    e.preventDefault();
    promotionDialog.close(piece);
  }
};
function focusSquare(square) {
  const board = $("board");
  const next = board.querySelector('[data-square="' + square + '"]');
  if (!next) return;
  const last = board.querySelector('[tabindex="0"]');
  if (last) last.tabIndex = -1;
  next.tabIndex = 0;
  boardCursor = square;
  next.focus({ preventScroll: true });
}
$("board").addEventListener("keydown", (e) => {
  if (!e.target.dataset.square || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") {
    e.preventDefault();
    picked = null;
    renderBoard();
    return;
  }
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[
    e.key
  ];
  if (!delta) return;
  e.preventDefault();
  e.stopPropagation();
  const squares = Array.from($("board").querySelectorAll("[data-square]"));
  const at = squares.indexOf(e.target),
    next = at + delta;
  if (Math.abs(delta) === 1 && Math.floor(at / 8) !== Math.floor(next / 8))
    return;
  if (squares[next]) focusSquare(squares[next].dataset.square);
});
function boardSquare(square, promotion) {
  boardCursor = square;
  let chess = currentChess(),
    p = chess.get(square);
  if (picked === square) {
    picked = null;
    renderBoard();
    return;
  }
  if (picked) {
    let legal = chess
      .moves({ square: picked, verbose: true })
      .filter((m) => m.to === square);
    if (legal.length) {
      if (legal.length > 1 && !promotion)
        return askPromotion(square, chess.turn());
      let m = chess.move({
        from: picked,
        to: square,
        ...(promotion ? { promotion } : {}),
      });
      let existing = selected.children.find(
        (x) =>
          x.move.from === m.from &&
          x.move.to === m.to &&
          x.move.promotion === (m.promotion || null),
      );
      if (existing) {
        choose(existing);
        return;
      }
      beginChange();
      let n = node(chess.fen(), selected, {
        san: m.san,
        from: m.from,
        to: m.to,
        promotion: m.promotion || null,
      });
      selected.children.push(n);
      selected = n;
      picked = null;
      changed("Added " + moveName(n) + ".");
      return;
    }
  }
  picked = p && p.color === chess.turn() ? square : null;
  renderBoard();
}
function renderBoard() {
  const chess = currentChess();
  const buf = boardMarkup(chess, picked, orientation, selected, options,
    analyze(chess, root, selected, orientation));
  const active = document.activeElement?.dataset.square;
  $("board").innerHTML = buf;
  if (active) focusSquare(active);
  else
    $("board").querySelector('[data-square="' + boardCursor + '"]').tabIndex =
      0;
  $("position").textContent =
    turnCaption(selected.fen) +
    (chess.isCheckmate()
      ? " · Checkmate"
      : chess.isCheck()
        ? " · Check"
        : chess.isStalemate()
          ? " · Stalemate"
          : "");
}
function renderTree() {
  const note = options.showOpenings ? openingNote : undefined;
  const label = note?.(selected) || "";
  $("opening-note").textContent = label;
  $("opening-note").hidden = !label;
  let t = $("tree"),
    old = t.scrollTop;
  const treeFocused = t.contains(document.activeElement);
  const markerFocus = document.activeElement?.dataset.markerNode;
  t.innerHTML =
    '<button class="move' +
    (root === selected ? " selected" : "") +
    '" data-node="' +
    root.id +
    '">Start</button>' +
    (root.marker ? markerButton(root) : "") +
    (root.after ? " " + commentLink(root, "after") : "") +
    "<div>" +
    (root.children.length
      ? treeLine(root.children[0], selected, true, note, tags.Result)
      : '<span class="comment">Play a move to begin.</span>') +
    "</div>";
  if (options.figurine) applyFigurineNotation(t);
  review.refresh(root, selected);
  t.scrollTop = old;
  let cur = t.querySelector(".move.selected");
  if (cur) {
    if (treeFocused) {
      const marker =
        markerFocus &&
        t.querySelector('[data-marker-node="' + markerFocus + '"]');
      (marker || cur).focus({ preventScroll: true });
    }
    let a = cur.getBoundingClientRect(),
      b = t.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) t.scrollTop += a.top - b.top - 12;
  }
}
function updateCommentIndicator(timing) {
  const tab = $(timing + "-comment-tab");
  const populated = Boolean(visibleComment(selected[timing]).trim());
  tab.classList.toggle("has-comment", populated);
  tab.setAttribute(
    "aria-label",
    tab.textContent.trim() + (populated ? ", contains text" : ""),
  );
}
function setCommentTab(mode) {
  const hasMove = Boolean(selected.parent);
  commentMode = mode === "before" && hasMove ? "before" : "after";
  $("before-comment-tab").disabled = !hasMove;
  for (const k of ["before", "after"]) {
    updateCommentIndicator(k);
    const active = commentMode === k;
    const tab = $(k + "-comment-tab");
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    $(k + "-comment-panel").hidden = !active;
  }
}
function renderSelection() {
  renderBoard();
  renderTree();
  $("selected-label").textContent = moveName(selected) + (isContinuation(selected) ? " · Continuation" : "");
  const resultButton = $("result-toggle");
  resultButton.disabled = !selected.parent || !mainline(selected);
  resultButton.classList.toggle("active", !!selected.resultEnd);
  resultButton.setAttribute("aria-pressed", String(!!selected.resultEnd));
  resultButton.title = resultButton.disabled ? "Select a mainline move" :
    (selected.resultEnd ? "Remove result marker" : "Mark last played move") + " (" + outcome(tags.Result) + ")";
  $("before").value = visibleComment(selected.before);
  $("before").disabled = !selected.parent;
  $("after").value = visibleComment(selected.after);
  setCommentTab(commentMode);
  $("promote").disabled = !selected.parent || mainline(selected);
  $("delete-line").disabled = !selected.parent;
  $("diagram-button").hidden = Boolean(selected.marker);
  $("remove-diagram").hidden = !selected.marker;
  $("current-nags").textContent = selected.nags.map((n) => "$" + n).join(" ");
  for (const x of document.querySelectorAll("[data-nag]")) {
    x.classList.toggle("active", selected.nags.includes(+x.dataset.nag));
    x.disabled = !selected.parent;
  }

  document.querySelector('[data-action="add-nag"]').disabled = !selected.parent;
  document.querySelector('[data-action="clear-nags"]').disabled =
    !selected.nags.length;
}
function ensurePreview() {
  if (previewValid) return;
  let parts = markdownParts(),
    count = 0;
  $("preview").innerHTML = parts
    .map((p) =>
      p.type === "game"
        ? gameFence(p.text)
        : p.type === "moves"
          ? movesFence(p.text)
          : p.type === "heading"
            ? "<h3>" + esc(p.text) + "</h3>"
            : diagram(p.data, ++count),
    )
    .join("");
  assignDiagramNumbers($("preview"), true);
  if (options.figurine) applyFigurineNotation($("preview"));
  previewValid = true;
}
function renderOutputs() {
  previewValid = false;
  renderOutputMode();
}
function preparePrint() {
  flushPending();
  ensurePreview();
  $("print-document").innerHTML = $("preview").innerHTML;
  // The print copy shares a document with the interactive preview.
  for (const board of $("print-document").querySelectorAll("[data-variation]"))
    board.removeAttribute("id");
  for (const link of $("print-document").querySelectorAll(
    ".variation-reference",
  ))
    link.removeAttribute("href");
  $("print-document").classList.toggle("two-columns", options.twoColumns);
}
const workspaceModes = ["annotate", "preview", "source", "annotated", "raw"];
const tabScroll = new Map();
function renderOutputMode() {
  const editing = previewMode === "annotate";
  $("annotate-panel").hidden = !editing;
  document.querySelector(".right").hidden = editing;
  const isPreview = previewMode === "preview",
    out = $("output-text");
  $("preview-scroll").hidden = !isPreview;
  out.hidden = isPreview;
  for (const mode of workspaceModes) {
    const tab = $(mode + "-tab"),
      active = mode === previewMode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  if (editing) return;
  out.setAttribute("aria-labelledby", previewMode + "-tab");
  if (isPreview) ensurePreview();
  else {
    const text =
      previewMode === "source"
        ? projectMarkdown()
        : previewMode === "annotated"
          ? pgnScope === "all" && games.length > 1
            ? allPGN()
            : annotatedPGN()
          : pgnScope === "all" && games.length > 1
            ? allPGN(true)
            : rawPGN();
    if (out.textContent !== text) out.textContent = text;
  }
  const isPGN = previewMode === "annotated" || previewMode === "raw";
  $("pgn-scope-bar").hidden = games.length < 2 || !isPGN;
  $("pgn-scope").value = pgnScope;
  const scopeLabel =
    games.length > 1
      ? (isPGN && pgnScope === "all"
          ? "All " + games.length + " games"
          : "Game " + (activeGame + 1) + " of " + games.length) + " · "
      : "";
  const info = $("output-info");
  if (previewMode === "source") {
    info.textContent = "Complete study (.cbpgn) · " + games.length +
      (games.length === 1 ? " game" : " games");
  } else if (isPGN) {
    info.textContent = scopeLabel + (previewMode === "raw"
      ? "Mainline only · no comments, NAGs or variations"
      : "Comments, NAGs and variations · no diagram markers");
  } else {
    let count = 0;
    walk(root, n => { if (n.marker) count++; });
    info.textContent = scopeLabel + count +
      (count === 1 ? " diagram" : " diagrams") + " · ChessMarkdown preview";
  }
}
function savePDF() {
  preparePrint();
  status("In the print dialog, select Save as PDF.");
  printWithTitle(exportBase(false));
}
function gameLabel(g) {
  return (g.tags.White || "White") + " — " + (g.tags.Black || "Black");
}
let renderedGames;
function renderCollection() {
  captureActive();
  const multiple = games.length > 1;
  $("collection-bar").hidden = !multiple;
  $("game-count").textContent =
    "Game " + (activeGame + 1) + " of " + games.length;
  const select = $("game-select");
  const label = (g, i) =>
    i + 1 + ". " + gameLabel(g) + " · " + (g.tags.Result || "*");
  if (renderedGames !== games || select.options.length !== games.length) {
    select.replaceChildren(
      ...games.map((g, i) => new Option(label(g, i), String(i))),
    );
    renderedGames = games;
  } else {
    const current = select.options[activeGame],
      text = label(games[activeGame], activeGame);
    if (current.textContent !== text) current.textContent = text;
  }
  select.value = String(activeGame);
  $("previous-game").disabled = activeGame === 0;
  $("next-game").disabled = activeGame === games.length - 1;
  for (const button of document.querySelectorAll('[data-action="remove-game"]'))
    button.disabled = !multiple;
  for (const el of document.querySelectorAll("[data-multi-only]"))
    el.hidden = !multiple;
  for (const el of document.querySelectorAll("[data-current-label]"))
    el.textContent =
      el.dataset.currentLabel +
      (multiple ? " — current game" : "") +
      (el.dataset.ellipsis ? "…" : "");
  for (const el of document.querySelectorAll("[data-project-label]"))
    el.textContent =
      el.dataset.projectLabel +
      (multiple ? " — all games" : "") +
      (el.dataset.ellipsis ? "…" : "");
}
function render() {
  renderCollection();
  let w = tags.White || "White",
    b = tags.Black || "Black";
  $("players").textContent = w + " — " + b;
  $("game-meta").textContent =
    [tags.Opening, tags.ECO, tags.Result].filter(Boolean).join(" · ") ||
    "Standard chess";
  $("docname").textContent = filename;
  renderSelection();
  renderOutputs();
  document.querySelector('[data-action="undo"]').disabled = !undo.length;
  document.querySelector('[data-action="redo"]').disabled = !redo.length;
}
function syncCommentSpellcheck() {
  const enabled = options.spellcheckComments;
  $("spellcheck-comments").checked = enabled;
  $("before").spellcheck = enabled;
  $("after").spellcheck = enabled;
}
function syncOptions() {
  syncCommentSpellcheck();
  $("show-openings").checked = options.showOpenings;
  $("export-openings").checked = options.exportOpenings;
  $("figurine").checked = options.figurine;
  $("coordinates").checked = options.coordinates;
  $("two-columns").checked = options.twoColumns;
  $("include-header").checked = options.includeHeader;
}
function changeNag(code) {
  if (!selected.parent) throw Error("Select a move first.");
  beginChange();
  if (selected.nags.includes(code))
    selected.nags = selected.nags.filter((x) => x !== code);
  else {
    if (code >= 1 && code <= 6)
      selected.nags = selected.nags.filter((x) => x < 1 || x > 6);
    if (code >= 10 && code <= 21)
      selected.nags = selected.nags.filter((x) => x < 10 || x > 21);
    selected.nags.push(code);
  }
  changed("Annotation updated.");
}
function initNags() {
  for (const [id, codes] of [
    ["quality", quick[0]],
    ["evaluation", quick[1]],
  ])
    $(id).innerHTML = codes
      .map(
        (n) =>
          '<button data-nag="' +
          n +
          '" title="' +
          esc(NAG_META[n].label) +
          '">' +
          nagSymbol(n) +
          "</button>",
      )
      .join("");
  fill($("annotations"));
  const toggle = document.createElement("button");
  toggle.id = "result-toggle";
  toggle.dataset.action = "toggle-result";
  toggle.textContent = "Result";
  $("annotations").querySelector(".annotation-group").before(toggle);
}
function openDiagram() {
  diagramNode = selected;
  let m = selected.marker || {
    caption: turnCaption(selected.fen),
    orientation,
    size: 350,
    coordinates: options.coordinates,
  };
  $("diagram-fen").value = selected.fen;
  $("diagram-caption").value = m.caption;
  $("diagram-orientation").value = m.orientation;
  $("diagram-size").value = m.size;
  $("diagram-coords").checked = m.coordinates !== false;
  $("diagram-arrows").value = m.arrows || "";
  $("diagram-highlights").value = m.highlight || "";
  $("diagram-circles").value = m.circles || "";
  $("diagram-dialog").showModal();
}
function exportBase(all = false) {
  return (
    safeFilename(filename) +
    (games.length > 1 ? (all ? "-all-games" : "-game-" + (activeGame + 1)) : "")
  );
}
function download(body, ext, type = "text/plain", scope = "current") {
  const name =
    (scope === "project"
      ? safeFilename(filename)
      : exportBase(scope === "all")) + ext;
  if (files.canSave && scope !== "project")
    return files.save(name, body, true, null, ext === ".cbmd" ? "document" : "pgn");
  downloadFile(body, name, type);
  notifyFile("Download started: " + name);
}
async function copy(body, label) {
  await copyText(body);
  status(label + " copied.");
}
let fenFeedbackTimer;
async function copyFen() {
  const button = $("copy-fen");
  clearTimeout(fenFeedbackTimer);
  button.textContent = "Copy FEN";
  await copy(selected.fen, "FEN");
  clearTimeout(fenFeedbackTimer);
  button.textContent = "Copied ✓";
  fenFeedbackTimer = setTimeout(() => {
    button.textContent = "Copy FEN";
  }, 1500);
}
function confirmReplace() {
  return confirm(
    "Replace " +
      (games.length > 1
        ? "the current collection of " + games.length + " games"
        : "the current game") +
      "? Save your study first to retain annotations and diagram markers.",
  );
}
function action(a) {
  flushPending();
  switch (a) {
    case "retry-autosave": {
      stopSaveTimers();
      savePending = false;
      autosave.retry(snapshot());
      break;
    }
    case "download-recovery":
      archiveDownload();
      break;
    case "manage-backups":
      showBackups(autosave, (raw) => {
        const previous = historyEntry(null);
        restore(JSON.parse(raw));
        pushHistory(undo, previous);
        redo = [];
        changed(
          "Recovery backup opened. Use Undo to return to the previous collection.",
        );
      });
      break;
    case "download-last-recovery":
      downloadLastRecovery();
      break;
    case "resume-autosave":
      resumeAutosave();
      break;
    case "new":
      if (!confirmReplace()) return;
      beginChange(null);
      loadPGN(tagText(DEFAULT_TAGS) + "\n\n*", "untitled");
      changed("New study.");
      break;
    case "add-game":
      checkAppend(1);
      beginChange(null);
      appendGames([parsePGN(tagText(DEFAULT_TAGS) + "\n\n*")]);
      changed("Added game " + (activeGame + 1) + ".");
      break;
    case "remove-game":
      if (games.length <= 1) return;
      if (
        !confirm(
          "Remove game " +
            (activeGame + 1) +
            " (" +
            gameLabel(games[activeGame]) +
            ") and its annotations? Undo can restore it.",
        )
      )
        return;
      beginChange(null);
      games.splice(activeGame, 1);
      activateGame(Math.min(activeGame, games.length - 1));
      if (games.length === 1) pgnScope = "current";
      changed("Game removed. " + games.length + " remaining.");
      break;
    case "previous-game":
      switchGame(activeGame - 1);
      break;
    case "next-game":
      switchGame(activeGame + 1);
      break;
    case "append-pgn":
      files.pick($("append-file"), "pgn", true);
      break;
    case "demo":
      if (!confirmReplace()) return;
      beginChange(null);
      loadPGN(EXAMPLE, "example");
      let b = root.children[0].children[0].children[0];
      b.marker = validatedMarker(b, {
        caption: "Black to move",
        orientation: "white",
        size: 300,
        coordinates: true,
      });
      choose(b);
      changed("Example loaded.");
      break;
    case "open":
    case "import-pgn":
      $("file").accept = a === "open" ? studyFiles : pgnFiles;
      files.pick($("file"), a === "open" ? "study" : "pgn");
      break;
    case "paste-pgn":
      $("paste-text").value = "";
      $("append-paste").checked = false;
      $("paste-dialog").showModal();
      $("paste-text").focus();
      break;
    case "import-paste": {
      const text = $("paste-text").value;
      if (!text.trim()) throw Error("Paste a PGN game first.");
      let parsed;
      try {
        parsed = loadGames(text, "", "pgn").games;
      } catch (error) {
        fileError(error);
        return;
      }
      const append = $("append-paste").checked;
      if (append) checkAppend(parsed.length);
      if (!append && !confirmReplace()) return;
      beginChange(null);
      if (append) appendGames(parsed);
      else replaceGames(parsed, "imported-game");
      $("paste-dialog").close();
      notifyFile(append ? "Appended PGN to your study." : "Imported PGN.");
      changed(
        parsed.length === 1 && !append
          ? "PGN imported."
          : (append ? "Appended " : "Imported ") + parsed.length + " game(s).",
      );
      break;
    }

    case "first":
      choose(root);
      break;
    case "prev":
      if (selected.parent) choose(selected.parent);
      break;
    case "next":
      if (selected.children.length) choose(selected.children[0]);
      break;
    case "last":
      choose(lastFrom(selected));
      break;
    case "flip":
      orientation = orientation === "white" ? "black" : "white";
      picked = null;
      renderBoard();
      queueAutosave();
      break;
    case "headers":
      $("headers-text").value = tagText(tags);
      $("headers-dialog").showModal();
      break;
    case "apply-headers": {
      let p = headerRead($("headers-text").value);
      if (p.movetext.trim())
        throw Error("Header editor accepts tag pairs only.");
      if (
        (p.tags.FEN || "") !== (tags.FEN || "") ||
        (p.tags.SetUp || "") !== (tags.SetUp || "")
      )
        throw Error("Import a new PGN to change the starting position.");
      if (p.tags.Result && !RESULTS.includes(p.tags.Result))
        throw Error("Invalid result.");
      validateVariant(p.tags);
      beginChange();
      tags = Object.assign(Object.create(null), DEFAULT_TAGS, p.tags);
      $("headers-dialog").close();
      changed("Game headers updated.");
      break;
    }
    case "undo":
      return stepHistory(undo, redo);
    case "redo":
      return stepHistory(redo, undo);
    case "toggle-result": {
      $("annotations").hidePopover();
      if (!selected.parent || !mainline(selected)) return;
      const old = markedResult(root);
      beginChange();
      if (old) delete old.resultEnd;
      if (old !== selected) selected.resultEnd = true;
      changed(selected.resultEnd ? "Result marked. Subsequent moves are analysis only." : "Result marker removed. All moves are included in PGN.");
      document.querySelector('[data-action="add-nag"]').focus({preventScroll:true});
      break;
    }
    case "promote": {
      if (!selected.parent) return;
      const end = markedResult(root);
      if (end && !isContinuation(selected) && !mainline(selected)) {
        if (end.children.length) throw Error("Move or remove the Result marker before replacing the played line.");
        beginChange();
        delete end.resultEnd;
        lastFrom(selected).resultEnd = true;
      } else beginChange();
      let n = selected;
      while (n.parent) {
        let arr = n.parent.children;
        let i = arr.indexOf(n);
        if (i > 0) {
          arr.splice(i, 1);
          arr.unshift(n);
        }
        n = n.parent;
      }
      changed("Line promoted to mainline.");
      break;
    }
    case "delete-line":
      if (
        !selected.parent ||
        !confirm(
          "Delete this move and all its continuation(s), comments and diagram markers?",
        )
      )
        return;
      beginChange();
      let p = selected.parent;
      p.children = p.children.filter((x) => x !== selected);
      selected = p;
      picked = null;
      changed("Line deleted.");
      break;
    case "add-nag":
      {
        const menu = $("annotations");
        const anchor = document
          .querySelector('[data-action="add-nag"]')
          .getBoundingClientRect();
        menu.showPopover();
        menu.querySelector("button").focus({ preventScroll: true });
        menu.style.left =
          Math.max(0, Math.min(innerWidth - menu.offsetWidth, anchor.left)) +
          "px";
        menu.style.top =
          Math.max(
            0,
            Math.min(innerHeight - menu.offsetHeight, anchor.bottom),
          ) + "px";
      }
      break;
    case "clear-nags":
      if (selected.nags.length) {
        beginChange();
        selected.nags = [];
        changed("Annotations cleared.");
      }
      break;
    case "diagram":
      openDiagram();
      break;
    case "apply-diagram": {
      if (!diagramNode) throw Error("No position selected.");
      let marker = validatedMarker(diagramNode, {
        caption: $("diagram-caption").value,
        orientation: $("diagram-orientation").value,
        size: Number($("diagram-size").value),
        coordinates: $("diagram-coords").checked,
        arrows: $("diagram-arrows").value,
        highlight: $("diagram-highlights").value,
        circles: $("diagram-circles").value,
      });
      beginChange();
      diagramNode.marker = marker;
      $("diagram-dialog").close();
      changed("Diagram marker saved.");
      $("remove-diagram").focus({ preventScroll: true });
      break;
    }
    case "remove-diagram":
      if (selected.marker) {
        beginChange();
        selected.marker = null;
        changed("Diagram marker removed.");
        $("diagram-button").focus({ preventScroll: true });
      }
      break;
    case "save-pgn":
      download(annotatedPGN(), ".pgn", "application/x-chess-pgn");
      break;
    case "save-raw-pgn":
      download(rawPGN(), "-raw.pgn", "application/x-chess-pgn");
      break;
    case "save-all-pgn":
      download(allPGN(), ".pgn", "application/x-chess-pgn", "all");
      break;
    case "save-all-raw-pgn":
      download(allPGN(true), "-raw.pgn", "application/x-chess-pgn", "all");
      break;
    case "save-md":
      download(markdown(), ".cbmd", "text/markdown");
      break;
    case "save-as":
    case "save-project":
      if (files.canSave) {
        return files.save(safeFilename(filename) + ".cbpgn", projectMarkdown(), a === "save-as", name => {
          filename = safeFilename(name);
          $("docname").textContent = filename;
          queueAutosave();
        });
      }
      // Older browsers still save by downloading a copy.
    case "download-copy":
      download(projectMarkdown(), ".cbpgn", "text/plain", "project");
      break;
    case "save-pdf":
      savePDF();
      break;
    case "copy-pgn":
      return copy(annotatedPGN(), "Annotated PGN");
    case "copy-raw-pgn":
      return copy(rawPGN(), "Raw PGN");
    case "copy-all-pgn":
      return copy(allPGN(), "All annotated games");
    case "copy-all-raw-pgn":
      return copy(allPGN(true), "All raw games");
    case "copy-game":
      return copy(fence("game", tagText(tags)), "Game header");
    case "copy-moves":
      return copy(fence("moves", movetext()), "Moves block");
    case "send-game":
      return parent.appendStudy(markdown(), "game");
    case "send-position":
      return parent.appendStudy(
        fence("chess", diagramBlock(selected)),
        "diagram",
      );
    case "copy-fen":
      return copyFen();
    case "copy-position":
      return copy(fence("chess", diagramBlock(selected)), "Chess diagram");
    case "copy-md":
      return copy(markdown(), "ChessMarkdown");
    case "annotate":
    case "preview":
    case "source":
    case "annotated":
    case "raw": {
      const panel = mode => $($(mode + "-tab").getAttribute("aria-controls"));
      tabScroll.set(previewMode, panel(previewMode).scrollTop);
      previewMode = a;
      renderOutputMode();
      panel(a).scrollTop = tabScroll.get(a) || 0;
      break;
    }
    case "help":
      $("help-dialog").showModal();
      break;
    case "board-analysis":
      $("analysis-settings").showModal();
      break;
    case "engine":
      $("engine-settings").showModal();
      break;
    case "licenses":
      $("licenses-dialog").showModal();
      break;
    case "close-dialog":
      document.querySelector("dialog[open]")?.close();
      break;
  }
}
function guarded(fn) {
  try {
    let v = fn();
    if (v && typeof v.catch === "function") v.catch(error);
  } catch (e) {
    error(e);
    if (document.querySelector("dialog[open]")) alert(e.message);
  }
}
$("tree").addEventListener("keydown", (event) => {
  const link = event.target.closest("[data-comment-node]");
  if (!link || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  link.click();
});
document.addEventListener("click", (e) => {
  let b = e.target.closest("button, [data-comment-node]");
  if (!b) return;
  let a = b.dataset.action;
  if (a) {
    b.closest("details")?.removeAttribute("open");
    guarded(() => action(a));
    return;
  }
  if (b.dataset.square)
    guarded(() => {
      flushPending();
      boardSquare(b.dataset.square);
    });
  if (b.dataset.nag)
    guarded(() => {
      flushPending();
      changeNag(+b.dataset.nag);
      if ($("annotations").contains(b))
        document
          .querySelector('[data-action="add-nag"]')
          .focus({ preventScroll: true });
    });
  if (b.dataset.markerNode || b.dataset.node || b.dataset.commentNode) {
    let n = null;
    const id = Number(
      b.dataset.markerNode || b.dataset.node || b.dataset.commentNode,
    );
    walk(root, (x) => {
      if (x.id === id) n = x;
    });
    if (n) {
      choose(n);
      if (b.dataset.commentNode) {
        setCommentTab(b.dataset.timing);
        $(commentMode).focus();
      }
      if (b.dataset.markerNode && n.marker) guarded(openDiagram);
    }
  }
});
document.addEventListener("click", (e) => {
  for (const d of document.querySelectorAll(
    ".topbar details[open],.output-menu[open]",
  ))
    if (!d.contains(e.target)) d.open = false;
});
document.querySelectorAll(".topbar details,.output-menu").forEach((d) =>
  d.addEventListener("toggle", () => {
    if (d.open)
      document.querySelectorAll(".topbar details,.output-menu").forEach((x) => {
        if (x !== d) x.open = false;
      });
  }),
);
for (const k of ["before", "after"]) {
  $(k + "-comment-tab").addEventListener("click", () => setCommentTab(k));
}
// Arrow keys move between comment tabs instead of navigating the chess game.
document.querySelector(".comment-tabs").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const next =
    e.key === "Home"
      ? "before"
      : e.key === "End"
        ? "after"
        : commentMode === "before"
          ? "after"
          : "before";
  setCommentTab(next);
  $(commentMode + "-comment-tab").focus();
});
for (const k of ["before", "after"]) {
  let session = null;
  $(k).addEventListener("focus", () => {
    session = null;
  });
  const commit = () =>
    guarded(() => {
      const value = $(k).value;
      if (value === visibleComment(selected[k])) return;
      if (session !== selected) {
        beginChange();
        session = selected;
      }
      selected[k] = editComment(selected[k], value);
      updateCommentIndicator(k);
      previewValid = false;
      queueCommentRender();
      queueAutosave();
      document.querySelector('[data-action="undo"]').disabled = false;
      document.querySelector('[data-action="redo"]').disabled = true;
      status("Comment updated.");
    });
  $(k).addEventListener("input", commit);
  $(k).addEventListener("change", commit);
}
for (const [id, k] of [
  ["show-openings", "showOpenings"],
  ["export-openings", "exportOpenings"],
  ["figurine", "figurine"],
  ["coordinates", "coordinates"],
  ["two-columns", "twoColumns"],
  ["include-header", "includeHeader"],
])
  $(id).addEventListener("change", () => {
    flushPending();
    options[k] = $(id).checked;
    render();
    queueAutosave();
  });
// Editor-only preference: no PGN or preview rebuild is required.
$("spellcheck-comments").addEventListener("change", () => {
  options.spellcheckComments = $("spellcheck-comments").checked;
  syncCommentSpellcheck();
  queueAutosave();
});
const files = localFiles("study", openLocalStudy);
$("saveAs").onclick = () => guarded(() => action("save-as"));
$("downloadCopy").onclick = () => guarded(() => action("download-copy"));
$("file").accept = studyFiles;
for (const input of [$("file"), $("append-file")]) {
  input.onchange = () => {
    const f = input.files[0];
    input.value = "";
    if (f) openLocalStudy(f, input.accept === studyFiles ? "study" : "pgn", input.id === "append-file").catch(fileError);
  };
}
async function openLocalStudy(f, kind, append) {
  const { text, legacy } = await readFile(f);
  const opened = loadGames(text, f.name, kind);
  flushPending();
  if (append) {
    checkAppend(opened.games.length);
    beginChange(null);
    appendGames(opened.games);
  } else {
    if (!confirmReplace()) return false;
    const saved = historyEntry(null);
    if (opened.data) {
      restore(opened.data, opened);
      filename = safeFilename(f.name);
    } else replaceGames(opened.games, safeFilename(f.name));
    pushHistory(undo, saved);
    redo = [];
  }
  const message = (append ? "Appended " : opened.data ? "Opened " : "Imported ") + f.name + ".";
  changed(message);
  notifyFile(message, legacy);
  return true;
}
$("game-select").addEventListener("change", () =>
  guarded(() => switchGame(Number($("game-select").value))),
);
$("pgn-scope").addEventListener("change", () => {
  pgnScope = $("pgn-scope").value === "all" ? "all" : "current";
  renderOutputMode();
  $("output-text").scrollTop = 0;
});
document.querySelector(".output-tabs").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  let modes = workspaceModes,
    idx = modes.indexOf(previewMode);
  idx =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? modes.length - 1
        : (idx + (e.key === "ArrowLeft" ? modes.length - 1 : 1)) % modes.length;
  e.preventDefault();
  e.stopPropagation();
  action(modes[idx]);
  $(modes[idx] + "-tab").focus();
});
document.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]")) return;
  if ($("annotations").contains(e.target)) {
    if (e.key === "Escape") {
      e.preventDefault();
      $("annotations").hidePopover();
      document
        .querySelector('[data-action="add-nag"]')
        .focus({ preventScroll: true });
    }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (!e.repeat) guarded(() => action(e.shiftKey ? "save-as" : "save-project"));
    return;
  }
  if (
    /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
    e.target.isContentEditable ||
    previewMode !== "annotate"
  )
    return;
  let a = { ArrowLeft: "prev", ArrowRight: "next", Home: "first", End: "last" }[
    e.key
  ];
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z")
    a = e.shiftKey ? "redo" : "undo";
  if (a) {
    e.preventDefault();
    guarded(() => action(a));
  }
});

// Lifecycle: save dirty model synchronously if the browser gives us a lifecycle event.
window.addEventListener("beforeprint", preparePrint);
window.addEventListener("pagehide", () => {
  if (autosave.dirty || savePending) flushAutosave(true);
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && (autosave.dirty || savePending))
    flushAutosave(true);
});
window.addEventListener("beforeunload", (e) => {
  if ((autosave.dirty || savePending) && !flushAutosave(true)) {
    e.preventDefault();
    e.returnValue = "";
  }
});

initNags();
const bootResult = autosave.boot((data) => {
  restore(data);
  render();
});
if (bootResult !== "restored") {
  options = { ...DEFAULT_OPTIONS };
  orientation = "white";
  if (bootResult === "empty") {
    loadPGN(EXAMPLE, "example");
    const b = root.children[0].children[0].children[0];
    b.marker = validatedMarker(b, {
      caption: "Black to move",
      orientation: "white",
      size: 300,
      coordinates: true,
    });
    selected = b;
    syncOptions();
    render();
    queueAutosave();
    flushAutosave();
  } else {
    loadPGN(tagText(DEFAULT_TAGS) + "\n\n*", "recovery-draft");
    syncOptions();
    render();
    autosave.dirty = false;
    status(
      "Temporary game loaded. Your previous browser data is protected.",
      true,
    );
  }
}
