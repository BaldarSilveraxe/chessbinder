import { testNative } from "./native.mjs";
import {testFiles} from "./file-flow.mjs";
import {testViewer} from "./viewer.mjs";
import { build } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const types = {
  ".wasm": "application/wasm",
  ".js": "application/javascript",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".css": "text/css",
};
const server = createServer(async (req, res) => {
  const path =
    new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
  try {
    if (
      !/^[\w./-]+$/.test(path) ||
      path.includes("..") ||
      !types[extname(path)]
    )
      throw Error();
    const file = await readFile(path);
    res.setHeader("Content-Type", types[extname(path)]);
    res.end(file);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  // Only this test page receives the private Markdown diagnostic functions.
  const diagnostic = await browser.newPage();
  const checks = await readFile("tests/markdown-checks.js", "utf8");
  const sourceJS = await readFile("js/chessmarkdown.js", "utf8");
  assert(!sourceJS.includes("function runTests("));
  assert(
    !(await readFile("dist/ChessBinder.html", "utf8")).includes(
      "function runTests(",
    ),
  );
  const editor = await readFile("src/markdown/editor.mjs", "utf8");
  const diagnosticJS = (
    await build({
      stdin: {
        contents: editor.replace(
          /^( *)initialize\(\);/m,
          () => checks + "\ninitialize();",
        ),
        resolveDir: resolve("src/markdown"),
      },
      bundle: true,
      format: "iife",
      target: "es2022",
      write: false,
    })
  ).outputFiles[0].text;
  await diagnostic.route("**/js/chessmarkdown.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: diagnosticJS,
    }),
  );
  await diagnostic.goto(origin + "#markdown");
  const diagnosticFrame = await (
    await diagnostic.locator("iframe").elementHandle()
  ).contentFrame();
  await diagnosticFrame.waitForFunction(
    () => typeof window.runMarkdownChecks === "function",
  );
  const results = await diagnosticFrame.evaluate(() =>
    window.runMarkdownChecks(),
  );
  assert(
    results.passed >= 44 && !results.failed,
    JSON.stringify(results.results.filter((t) => !t.passed)),
  );
  console.log(results.passed, "Markdown checks passed");
  await diagnostic.close();
  for (const name of ["markdown", "annotator"]) {
    const solo = await browser.newPage();
    const errors = [];
    solo.on("pageerror", (e) => errors.push(e.message));
    await solo.goto(origin + "chess" + name + ".html");
    await solo
      .locator(name === "markdown" ? "#preview svg" : "#board svg")
      .first()
      .waitFor({ state: "attached", timeout: 5000 });
    if(name==="markdown"){
      const run=id=>solo.locator("#"+id).evaluate(b=>b.click())
      const source=solo.locator("#source")
      const starter=await source.inputValue()
      assert.equal(await solo.locator("#preview .sheet").count(),2)
      await run("manualPreview")
      await source.fill("# Private notes")
      await solo.waitForFunction(()=>localStorage.getItem("chessBinderDraftV1")==="# Private notes")
      assert.equal(await solo.locator("#preview .sheet").count(),2)
      await run("refreshPreview")
      assert.match(await solo.innerText("#preview"),/Private notes/)
      await run("readGuide")
      assert((await solo.locator("#guidePages .sheet").count())>10)
      await run("closeGuide")
      assert.equal(await source.inputValue(),"# Private notes")
      await run("manualPreview")
      await solo.reload()
      assert.equal(await source.inputValue(),"# Private notes")
      solo.on("dialog",d=>d.accept())
      await run("readGuide")
      await run("loadGuide")
      assert((await source.inputValue()).includes("ChessMarkdown User Guide"))
      await run("loadStarter")
      assert.equal(await source.inputValue(),starter)
    }
    assert.equal(await solo.locator('[data-action^="send-"]').count(), 0);
    assert.deepEqual(errors, []);
    await solo.close();
  }
  for (const url of [
    origin,
    pathToFileURL(resolve("dist/ChessBinder.html")).href,
  ]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [],
      messages = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", async (d) => {
      messages.push(d.message());
      await d.accept();
    });
    await page.goto(url);
    await page.click('section a[href="#viewer"]');
    const viewer = page.frameLocator('iframe[title="ChessViewer — ChessBinder"]');
    await viewer.locator("#next").click();
    await page.click('nav a[href="#home"]');
    await page.click('nav a[href="#viewer"]');
    await viewer.locator("#caption").waitFor();
    assert.equal(await viewer.locator("#caption").innerText(), "1. d4");
    await page.reload();
    await viewer.locator("#caption").waitFor();
    assert.equal(await viewer.locator("#caption").innerText(), "1. d4");
    await page.click('nav a[href="#about"]');
    const about = page.frameLocator('iframe[title="About — ChessBinder"]');
    assert.match(
      await about.locator("details pre").first().textContent(),
      /Redistribution and use/,
    );
    await page.click('nav a[href="#home"]');
    const clean = async () =>
      assert(
        !(await page
          .locator("body")
          .innerText()
          .then((t) => t.includes("undefined"))),
      );
    await clean();
    async function editor(name) {
      await page.locator('nav a[href="#' + name + '"]').click();
      const f = page.frameLocator(
        'iframe[title="Chess' +
          name[0].toUpperCase() +
          name.slice(1) +
          ' — ChessBinder"]',
      );
      await f
        .locator("#annotations button")
        .first()
        .waitFor({ state: "attached" });
      return f;
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    const a = await editor("annotator");
    assert(
      await a.locator("#after").evaluate((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.height >= 70 &&
          box.bottom <= innerHeight &&
          box.bottom <= el.closest(".left").getBoundingClientRect().bottom
        );
      }),
      "Comment editor must fit on a laptop display",
    );
    await page.setViewportSize({ width: 1366, height: 657 });
    assert.equal(await a.locator(".nav button").count(), 4);
    assert.equal(await a.locator("#selected-label + #hint").count(), 1);
    assert(await a.locator("#after").evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.height >= 70 && box.bottom <= Math.min(innerHeight,
        el.closest(".left").getBoundingClientRect().bottom);
    }), "Hint must leave the full comment box visible at 1366×657");
    await page.setViewportSize({ width: 1366, height: 768 });
    assert.equal(await a.locator(".output-tabs .active").innerText(), "Annotate");
    assert(await a.locator("#board").evaluate(el => el.offsetWidth > 350));
    assert(await a.locator("#after").evaluate(el => el.offsetHeight > 120));
    const show = a.locator("#show-openings");
    const publish = a.locator("#export-openings");
    const note = a.locator("#opening-note");
    const optionsMenu = a.getByText("Options", { exact: true }).first();
    const originalNote = await a.locator("#after").inputValue();
    await optionsMenu.click();
    assert(!(await show.isChecked()) && !(await publish.isChecked()));
    await show.check();
    assert.match(
      await note.textContent(),
      /A45 — Indian Defense: Accelerated London System/,
    );
    assert(await note.isVisible());
    assert.equal(await a.locator("#after").inputValue(), originalNote);
    await a.locator("#preview-tab").click();
    assert.doesNotMatch(
      await a.locator("#preview").innerText(),
      /Accelerated London/,
    );
    await optionsMenu.click();
    await publish.check();
    await show.uncheck();
    assert(!(await note.isVisible()));
    assert.match(await a.locator("#preview").innerText(), /Accelerated London/);
    const openingStyle = async (frame) =>
      frame
        .locator("#preview .move-opening")
        .first()
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return [
            style.fontStyle,
            style.fontWeight,
            el.textContent.slice(0, 5),
          ];
        });
    assert.deepEqual(await openingStyle(a), ["italic", "400", "[A40]"]);
    assert((await a.locator("#preview .move-quote").count()) > 0);
    await publish.uncheck();
    await optionsMenu.click();
    await a.locator("#annotate-tab").click();
    assert.equal(await a.locator("#after").inputValue(), originalNote);
    const square = (name) => a.locator('[data-square="' + name + '"]');
    const focused = (locator) =>
      locator.evaluate((el) => el === document.activeElement);
    const fenButton = a.locator("#copy-fen");
    await fenButton.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.copiedText = text;
          },
        },
      });
    });
    const copiedFen = () => fenButton.evaluate(() => window.copiedText);
    await a.locator("#tree [data-node]").first().press("Home");
    assert(await a.locator("#delete-line").isDisabled());
    await fenButton.click();
    assert.equal(
      await copiedFen(),
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    );
    assert.equal(await fenButton.innerText(), "Copied ✓");
    await a.locator("#copy-fen").filter({ hasText: "Copy FEN" }).waitFor();
    await a.locator("#tree [data-node]").nth(1).press("Enter");
    assert(await focused(a.locator("#tree .move.selected")));
    await a.getByText("Edit", { exact: true }).first().click();
    await a.locator('.menu [data-action="copy-fen"]').click();
    assert.equal(
      await copiedFen(),
      "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1",
    );
    await a.locator("#tree .move.selected").press("ArrowRight");
    assert(await focused(a.locator("#tree .move.selected")));
    await a.locator("#tree .move.selected").press("Home");
    assert.equal(await a.locator('#board [tabindex="0"]').count(), 1);
    await square("e2").press("Enter");
    assert(await focused(square("e2")));
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    assert(await focused(square("e4")));
    await page.keyboard.press("Space");
    assert(await focused(square("e4")));
    assert.match(await a.locator("#tree .move.selected").innerText(), /e4/);
    await fenButton.click();
    assert.equal(
      await copiedFen(),
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    );
    await fenButton.evaluate(() => {
      delete navigator.clipboard;
    });
    await a.locator('[data-action="add-nag"]').click();
    await a.locator('#annotations [data-nag="144"]').press("Enter");
    assert(await focused(a.locator('[data-action="add-nag"]')));
    assert.match(await a.locator("#current-nags").innerText(), /\$144/);
    await a.locator("#diagram-button").click();
    await a.locator('[data-action="apply-diagram"]').click();
    assert(await focused(a.locator("#remove-diagram")));
    await a.locator("#remove-diagram").press("Enter");
    assert(await focused(a.locator("#diagram-button")));
    await square("e7").press("Enter");
    await page.keyboard.press("Escape");
    assert.equal(await a.locator("#board .target").count(), 0);
    await a.locator("#after").fill("Comment");
    await a.locator("#after").press("ArrowLeft");
    assert(await focused(a.locator("#after")));
    const action = (name) =>
      a
        .locator('[data-action="' + name + '"]')
        .first()
        .evaluate((b) => b.click());
    const game =
      '[White "Player A"]\n[Black "Player B"]\n[Result "*"]\n\n1. d4 $1 {Plan [%clk 0:05:00]} (1. e4 e5 (1... c5)) 1... Nf6 2. Bf4 *';
    async function load(text) {
      await action("paste-pgn");
      await a.locator("#paste-text").fill(text);
      await action("import-paste");
      await a.locator("#paste-dialog").waitFor({ state: "hidden" });
      await action("annotated");
      const output = await a.locator("#output-text").textContent();
      await action("annotate");
      return output;
    }
    await load(
      "1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nxd4 5. Qxd4 c5 6. Qd3 Ne7 7. Nc3 b6 8. Be3 Nc6 9. O-O-O Be7 10. f4 O-O 11. Nd5 Bh4 12. g3 Bf6 13. g4 Bb7 14. Nxf6+ Qxf6 15. Qxd7 15... {Black is left with bad options.} Rab8 {After the rook move.} *",
    );
    const beforeLink = a.locator('#tree [data-timing="before"]');
    const afterLink = a.locator('#tree [data-timing="after"]');
    const color = (link) => link.evaluate((el) => getComputedStyle(el).color);
    assert.notEqual(await color(beforeLink), await color(afterLink));
    await beforeLink.click();
    assert.equal(
      await a.locator("#selected-label").textContent(),
      "15... Rab8",
    );
    assert(await focused(a.locator("#before")));
    assert.equal(
      await a.locator("#before").inputValue(),
      "Black is left with bad options.",
    );
    const dots = () => a.locator(".comment-tabs .has-comment").count();
    assert.equal(await dots(), 2);
    await a.locator("#before").fill("");
    assert.equal(await dots(), 1);
    await a.locator("#before").fill("Revised note");
    assert.equal(await dots(), 2);
    await beforeLink.filter({ hasText: "Revised note" }).waitFor();
    await afterLink.press("Enter");
    assert(await focused(a.locator("#after")));
    assert.equal(
      await a.locator("#after").inputValue(),
      "After the rook move.",
    );
    await beforeLink.press("Space");
    assert(await focused(a.locator("#before")));
    await a.locator("#tree .move.selected").press("ArrowLeft");
    assert.equal(await dots(), 0);
    await afterLink.click();
    assert.equal(await dots(), 2);
    const fenGame = (fen) =>
      '[Variant "From Position"]\n[SetUp "1"]\n[FEN "' + fen + '"]\n\n*';
    await load(fenGame("7k/P7/8/8/8/8/8/7K w - - 0 1"));
    await action("headers");
    await action("apply-headers");
    assert(!(await a.locator("#headers-dialog").isVisible()));
    await square("a7").press("Enter");
    await square("a8").press("Enter");
    assert.equal(await a.locator("#promotion-choices button").count(), 4);
    assert(await focused(a.locator('[data-piece="q"]')));
    await page.keyboard.press("Escape");
    await a.locator("#promotion").waitFor({ state: "hidden" });
    // The dialog hides before its close event clears the selected pawn.
    await a.locator("#board .selected").waitFor({ state: "detached" });
    assert.equal(await a.locator("#tree .move").count(), 1);
    await square("a7").press("Enter");
    await square("a8").press("Enter");
    await a.locator("#promotion").waitFor({ state: "visible" });
    await page.keyboard.press("n");
    await a
      .locator('#board [data-square="a8"][aria-label="a8 White n"]')
      .waitFor();
    assert(await focused(square("a8")));
    await load(fenGame("7k/8/8/8/8/8/p7/7K b - - 0 15"));
    await square("a2").click();
    await square("a1").click();
    await a.locator('#promotion [data-piece="r"]').click();
    await a.locator('#board [aria-label="a1 Black r"]').waitFor();
    await load("1. d4 {Note [%clk 0:03:00] [%cal Gd4e5] [%csl Rd4]} Nf6 *");
    await a.locator("#tree .comment[data-comment-node]").first().click();
    assert.equal(await a.locator("#after").inputValue(), "Note");
    assert.equal(await a.locator("#board .board-arrow").count(), 1);
    assert.equal(await a.locator("#board .board-circle").count(), 1);
    await a.locator("#after").fill("Edited");
    await action("annotated");
    assert.match(await a.locator("#output-text").textContent(), /Edited .*%clk.*%cal.*%csl/);
    await load("1. e4 1-0");
    const toggleResult = async () => {
      await a.locator('[data-action="add-nag"]').click();
      await a.locator("#result-toggle").click();
    };
    await action("last");
    assert.equal(await a.locator("#tree .game-end").innerText(), "1–0");
    assert.equal(await a.locator("#tree .continuation").count(), 0);
    await square("e7").click();
    await square("e5").click();
    assert.match(await a.locator("#tree .continuation").innerText(), /Had the game continued…/);
    assert.match(await a.locator("#selected-label").innerText(), /Continuation/);
    for (const mode of ["annotated","raw"]) {
      await action(mode);
      assert.doesNotMatch(await a.locator("#output-text").textContent(), /e5/);
    }
    await action("annotate");
    await action("headers");
    const tagsText = a.locator("#headers-text");
    await tagsText.fill((await tagsText.inputValue()).replace("1-0","1/2-1/2"));
    await action("apply-headers");
    assert.equal(await a.locator("#tree .game-end").innerText(), "½–½");
    await action("preview");
    assert.match(await a.locator("#preview").innerText(), /Had the game continued…/);
    await action("annotate");
    await action("prev");
    await toggleResult();
    await action("annotated");
    assert.match(await a.locator("#output-text").textContent(), /e4 e5 1\/2-1\/2/);
    await action("annotate");
    await action("undo");
    assert.equal(await a.locator("#tree .continuation").count(), 1);
    await toggleResult();
    await toggleResult();
    assert.equal(await a.locator("#tree .continuation").count(), 1);
    const exported = await load(game);
    for (const tok of ["Player A", "$1", "Plan", "[%clk", "c5", "Bf4"])
      assert(exported.includes(tok));
    assert.equal(await load(exported), exported);
    await a.locator("#tree .variant .move").first().click();
    await a.locator("#diagram-button").click();
    await a.locator("#diagram-caption").fill("Custom side line");
    await action("apply-diagram");
    await action("preview");
    async function followReference(frame) {
      const link = frame.locator("#preview .variation-reference").first();
      assert.equal(await link.textContent(), "See Diagram V1.");
      await link.click();
      const target = frame
        .locator('#preview figure[data-variation="V1"]')
        .first();
      assert(await focused(target));
      assert.equal(await target.locator(".diagram-number").count(), 1);
      assert.equal(
        await target.locator("figcaption").textContent(),
        "Diagram V1 — 1. e4 — Custom side line",
      );
    }
    await followReference(a);
    await action("annotate");
    await action("send-game");
    const m = page.frameLocator('iframe[title="ChessMarkdown — ChessBinder"]');
    await m.locator("#source").waitFor();
    const md = await (
      await page
        .locator('iframe[title="ChessMarkdown — ChessBinder"]')
        .elementHandle()
    ).contentFrame();
    await md.waitForFunction(() =>
      document.querySelector("#source").value.includes("Player A"),
    );
    const source = m.locator("#source");
    await followReference(m);
    const first = await source.inputValue();
    assert(
      first.startsWith("---\nfigurine:") &&
        !first.includes("Get the bishop out first"),
    );
    assert.match(
      await m.locator("#status").innerText(),
      /Game inserted on page 1/,
    );
    await source.press("Control+z");
    assert((await source.inputValue()).includes("Get the bishop out first"));
    await editor("annotator");
    await action("send-position");
    assert((await source.inputValue()).startsWith("```chess"));
    await source.press("Control+z");
    assert((await source.inputValue()).includes("Get the bishop out first"));
    const edited = (await source.inputValue()) + "\nMy own notes\n" + "\\pagebreak\nTest page\n".repeat(11);
    await source.fill(edited);
    await editor("annotator");
    await action("send-game");
    assert((await source.inputValue()).startsWith(edited));
    assert(
      !(await source.inputValue()).slice(edited.length).includes("figurine:"),
    );
    assert.match(
      await m.locator("#status").innerText(),
      /Game inserted on page [1-9]\d/,
    );
    assert(await m.locator(".preview-area").evaluate((el) => el.scrollTop > 0));
    await source.fill("");
    await editor("annotator");
    await action("send-position");
    assert((await source.inputValue()).includes("fen:"));
    assert.match(
      await m.locator("#status").innerText(),
      /Diagram inserted on page 1/,
    );
    assert(await md.evaluate(() => !ChessMarkdown.runTests));
    assert.deepEqual(
      await a.locator("#annotations button:not(#result-toggle)").allTextContents(),
      await m.locator("#annotations button").allTextContents(),
    );
    for (const frame of [a, m]) {
      const codes = await frame
        .locator("#annotations [data-nag]")
        .evaluateAll((nodes) => nodes.map((n) => Number(n.dataset.nag)));
      assert.equal(new Set(codes).size, 64);
      for (const n of [42, 43, 46, 47, 144]) assert(codes.includes(n));
    }
    // Make the variation comment longer than one column. Check all text
    // survives pagination and that the opening stays with the associated move.
    const longNote = "strategy ".repeat(1200);
    await source.fill(
      [
        "---",
        "columns: 2",
        "---",
        "```moves",
        "1. e4 {B00 — King's Pawn Game} {Take the center.}",
        "(1. d4 d5 (1... Nf6 {" + longNote + "finished}) 2. Bf4)",
        "1... e5",
        "```",
      ].join("\n"),
    );
    await m
      .locator("#preview .move-comment")
      .filter({ hasText: "finished" })
      .waitFor();
    assert.deepEqual(await openingStyle(m), ["italic", "400", "[B00]"]);
    assert((await m.locator("#preview .page-column").count()) > 2);
    assert.equal(await m.locator(".sheet.overflowing").count(), 0);
    assert.equal(
      (await m.locator("#preview").textContent()).match(/strategy/g).length,
      1200,
    );
    assert(
      await m
        .locator("#preview .move-opening")
        .evaluate(
          (el) =>
            el.parentElement.previousElementSibling?.querySelector(
              ".move-mainline",
            ) !== null &&
            !!el.parentElement.nextElementSibling?.querySelector(
              ".move-comment",
            ),
        ),
    );
    assert(
      await m
        .locator("#preview .move-quote .move-comment")
        .first()
        .evaluate(
          (el) =>
            getComputedStyle(el.parentElement).borderLeftStyle === "solid" &&
            el.parentElement.style.getPropertyValue("--depth") === "2",
        ),
    );
    await page.setViewportSize({ width: 340, height: 680 });
    await m.locator("#source").fill("Narrow screen");
    await md.waitForFunction(() =>
      document.querySelector("#status").textContent.includes("Print-ready SVG"),
    );
    assert(
      await m.locator("#status").evaluate((el) => {
        const r = el.getBoundingClientRect(),
          box = el.parentElement.getBoundingClientRect();
        return (
          r.bottom <= box.bottom + 1 &&
          r.right <= innerWidth + 1 &&
          el.scrollHeight <= el.clientHeight + 1
        );
      }),
      "status clipped",
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    await editor("annotator");
    await action("send-position");
    await md.waitForFunction(() =>
      document.querySelector("#source").value.includes("fen:"),
    );
    await md.evaluate(() => {
      delete window.appendStudyText;
    });
    await editor("annotator");
    await action("send-game");
    assert(messages.at(-1).includes("Could not confirm"));
    await editor("annotator");
    await load(
      game +
        '\n\n[White "Second"]\n[Black "Other"]\n[Result "*"]\n\n1. c4 e5 *',
    );
    const after = a.locator("#after");
    const count = () => a.locator("#game-select option").count();
    assert.equal(await count(), 2);
    await after.fill("First note");
    await action("next-game");
    await after.fill("Second note");
    await a.locator("#source-tab").click();
    assert(await a.locator("#board").isHidden());
    const study = await a.locator("#output-text").textContent();
    assert.match(study, /First note/);
    assert.match(study, /Second note/);
    await a.locator("#source-tab").press("Home");
    assert.equal(await after.inputValue(), "Second note");
    await action("previous-game");
    await action("undo");
    assert.equal(await a.locator("#game-select").inputValue(), "1");
    assert.equal(await after.inputValue(), "");
    await action("redo");
    assert.equal(await after.inputValue(), "Second note");
    await action("remove-game");
    await action("undo");
    assert.equal(await count(), 2);
    await action("undo");
    assert.equal(await after.inputValue(), "");
    await action("redo");
    await action("previous-game");
    assert.equal(await after.inputValue(), "First note");
    await action("add-game");
    assert.equal(await count(), 3);
    await action("undo");
    assert.equal(await count(), 2);
    await action("next-game");
    assert.equal(await after.inputValue(), "Second note");
    await action("previous-game");
    await action("next-game");
    await page.waitForFunction(
      () =>
        document
          .querySelector("iframe:not([hidden])")
          .contentDocument.querySelector("#autosave-status").dataset.state ===
        "saved",
    );
    await page.reload();
    await a.locator("#after").waitFor();
    assert.equal(await after.inputValue(), "Second note");
    await action("previous-game");
    assert.equal(await after.inputValue(), "First note");
    await action("next-game");
    await page.evaluate(() => {
      const key = "chessBinderPGNProjectV0",
        prefix = key + ".recovery.";
      localStorage.setItem(prefix + "20260101000000000", "broken");
      localStorage.setItem(
        prefix + "20260102000000000",
        localStorage.getItem(key),
      );
    });
    await action("add-game");
    await action("manage-backups");
    const rows = a.locator("#backup-list li");
    assert.equal(await rows.count(), 2);
    assert(await rows.first().getByText("Delete").isDisabled());
    await rows.last().getByText("Restore").click();
    assert((await a.locator("#backup-warning").textContent()).length > 0);
    assert.equal(await count(), 3);
    await rows.last().getByText("Delete").click();
    assert.equal(await rows.count(), 1);
    await rows.first().getByText("Restore").click();
    assert.equal(await count(), 2);
    await action("undo");
    assert.equal(await count(), 3);
    await action("redo");
    assert.equal(await count(), 2);
    await load('[SetUp "1"]\n[FEN "1r3r1k/8/8/8/1N1R1N2/8/7P/K7 w - - 0 1"]\n\n*');
    await action("board-analysis");
    const checks = a.locator("#analysis-settings table input");
    assert.equal(await checks.count(), 6);
    assert.equal(await a.locator("#analysis-settings input:checked").count(), 0);
    for (const check of await checks.all()) await check.check();
    const pawn = a.locator('#board .analysis-loose[data-square="h2"]');
    assert.equal(await pawn.count(), 0);
    await a.locator("#loose-pawns").check();
    assert.equal(await pawn.count(), 1);
    const overloaded = a.locator('#board .analysis-over[data-square="d4"]');
    assert.equal(await overloaded.count(), 1);
    await a.locator("#analysis-settings .primary").click();
    await action("flip");
    assert.equal(await overloaded.count(), 1);
    await action("flip");
    await action("board-analysis");
    await a.locator("#clear-analysis").click();
    assert.equal(await a.locator("#analysis-settings input:checked").count(), 0);
    assert.equal(await a.locator('#board [class*="analysis-"]').count(), 0);
    await a.locator("#analysis-settings .primary").click();
    const hint = a.locator("#hint");
    const clue = a.locator("#hint-result");
    assert.equal(await hint.innerText(), "Hint ↩");
    assert(await hint.isDisabled());
    assert(await clue.isHidden());
    const release = JSON.parse(await readFile("package.json", "utf8")).version;
    assert.equal(await a.locator(".brand small").innerText(), "v" + release);
    assert.equal(await a.locator("#help-dialog h2").first().textContent(), "ChessAnnotator v" + release);
    // Use the actual single-threaded engine in both hosted and file: modes.
    const original = await load("1. f3 e5 2. g4 Qh4# 0-1");
    await optionsMenu.click();
    await a.locator('[data-action="engine"]').click();
    const engineToggle = a.locator("#review-enabled");
    const closeSettings = () => a.locator("#engine-settings .primary").click();
    assert(!(await engineToggle.isChecked()));
    const meter = a.locator("#show-meter");
    const floating = a.locator("#show-symbol");
    assert(!(await meter.isChecked()));
    assert(await floating.isDisabled());
    await meter.check();
    await closeSettings();
    await action("first");
    const badge = a.locator("#bar-symbol .nag");
    assert.match(await badge.getAttribute("aria-label"), /Drawish/);
    await action("last");
    assert(await hint.isDisabled());
    await a.locator("#bar:not([aria-busy])").waitFor({ timeout: 45000 });
    assert.match(await badge.getAttribute("aria-label"), /Black.*decisive/);
    await action("engine");
    await floating.uncheck();
    assert(await a.locator("#bar-symbol").isHidden());
    await floating.check();
    assert.equal(await a.locator("#review-threshold").inputValue(), "50");
    assert.equal(await a.locator("#review-scope").inputValue(), "main");
    assert.equal(await a.locator("#review-depth").inputValue(), "standard");
    await a.locator("#review-depth").selectOption("quick");
    await engineToggle.check();
    await closeSettings();
    await a
      .locator("#review-progress")
      .filter({ hasText: "Stockfish review complete" })
      .waitFor({ timeout: 90000 });
    const flag = a
      .locator("#tree .move")
      .filter({ hasText: "g4" })
      .locator("xpath=following-sibling::*[1][@class='review-diamond']");
    assert.equal(await flag.innerText(), "◇");
    assert.equal(await flag.getAttribute("title"), null);
    assert.equal(await flag.evaluate((el) => el.tabIndex), -1);
    assert.equal(await flag.getAttribute("role"), "img");
    const selection = await a.locator("#selected-label").textContent();
    await flag.click();
    assert.equal(await a.locator("dialog[open]").count(), 0);
    assert.equal(await a.locator("#selected-label").textContent(), selection);
    assert.equal(await flag.count(), 1);
    await a.locator("#tree button.move").filter({ hasText: "g4" }).first().click();
    assert.equal(await hint.innerText(), "Hint ↩");
    assert.equal(await hint.getAttribute("title"), "Step back and get a hint for an alternative move.");
    await hint.click();
    assert.equal(await a.locator("#tree .move.selected").innerText(), "e5");
    assert.match(await a.locator("#hint-context").innerText(), /alternative to 2\. g4/);
    await clue.locator("svg").first().waitFor({ timeout: 60000 });
    assert(await hint.isDisabled());
    await clue.click();
    assert(await hint.isVisible());
    assert(await hint.isDisabled());
    await action("next");
    assert.equal(await a.locator("#hint-context").innerText(), "");
    assert.equal(await hint.innerText(), "Hint ↩");
    assert.equal(await a.locator("#output-text").textContent(), original);
    await action("engine");
    await a.locator("#review-threshold").selectOption("200");
    await a.locator("#review-progress").filter({ hasText: "Stockfish review complete" }).waitFor();
    assert.equal(
      await a.locator("#review-progress").textContent(),
      "Stockfish review complete · 1 critical moment",
    );
    await engineToggle.uncheck();
    assert.equal(await a.locator(".review-diamond").count(), 0);
    assert(await hint.isDisabled());
    await engineToggle.check();
    assert.equal(await flag.count(), 1);
    await closeSettings();
    await action("engine");
    await engineToggle.uncheck();
    assert(await a.locator("#bar").isVisible());
    await meter.uncheck();
    assert(await a.locator("#bar").isHidden());
    await closeSettings();
    assert.equal(await a.locator("#output-text").textContent(), original);
    await page.locator('nav a[href="#home"]').click();
    await clean();
    assert.deepEqual(errors, []);
    console.log(url, "production integration checks passed");
    await page.close();
  }
  await testViewer(browser,origin);
  await testFiles(browser,origin);
  await testNative(browser, origin);
} finally {
  await browser.close();
  server.close();
}
