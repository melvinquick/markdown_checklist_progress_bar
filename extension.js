"use strict";

const vscode = require("vscode");
const { parseSections, sectionAt, stripQuotes, TASK } = require("./parser");

/** @typedef {import("vscode").TextEditor} TextEditor */
/** @typedef {import("vscode").TextDocument} TextDocument */
/** @typedef {import("vscode").ExtensionContext} ExtensionContext */
/** @typedef {import("vscode").TextEditorDecorationType} DecorationType */
/** @typedef {import("vscode").StatusBarItem} StatusBarItem */
/** @typedef {import("vscode").WorkspaceConfiguration} WorkspaceConfiguration */
/** @typedef {import("./parser").Section} Section */

/**
 * @typedef {object} DecorationResult
 * @property {string} key
 * @property {Section} section
 * @property {string} label
 */

const CONFIG = "checklistProgress";

/** @type {DecorationType} */
let decorationType;

/** @type {StatusBarItem} */
let statusItem;

/** @type {boolean} */
let enabled = true;

/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;

// editor -> { key, section, label }   (avoids re-rendering on every keystroke)
/** @type {WeakMap<TextEditor, DecorationResult>} */
let applied = new WeakMap();

// uri -> { text, sections }           (avoids re-parsing unchanged documents)
/** @type {Map<string, { text: string, sections: Section[] }>} */
const cache = new Map();

/** @returns {WorkspaceConfiguration} */
function cfg() {
  return vscode.workspace.getConfiguration(CONFIG);
}

/**
 * @param {number} done
 * @param {number} total
 * @param {number} length
 * @returns {string}
 */
function buildBar(done, total, length) {
  if (total <= 0) return "";
  const filled = Math.max(
    0,
    Math.min(length, Math.round((done / total) * length)),
  );
  return "\u25B0".repeat(filled) + "\u25B1".repeat(length - filled);
}

/**
 * @param {Section} section
 * @param {number} length
 * @returns {string}
 */
function formatLabel(section, length) {
  const pct =
    section.total > 0 ? Math.round((section.done / section.total) * 100) : 0;
  return (
    `${buildBar(section.done, section.total, length)}  ` +
    `${section.done}/${section.total} \u00b7 ${pct}%`
  );
}

/**
 * @param {string} color
 * @returns {DecorationType}
 */
function createDecorationType(color) {
  return vscode.window.createTextEditorDecorationType({
    after: {
      margin: "0 0 0 2em",
      fontStyle: "italic",
      color: color || new vscode.ThemeColor("editorCodeLens.foreground"),
    },
    rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed,
  });
}

/**
 * @param {TextDocument} doc
 * @returns {Section[]}
 */
function sectionsFor(doc) {
  const key = doc.uri.toString();
  const text = doc.getText();

  const hit = cache.get(key);
  if (hit && hit.text === text) return hit.sections;

  const sections = parseSections(text.split(/\r\n|\r|\n/), {
    countNested: cfg().get("countNested", true),
  });

  cache.set(key, { text, sections });
  return sections;
}

/**
 * @param {TextDocument} doc
 * @param {Section} section
 * @returns {number}
 */
function findFirstTaskLine(doc, section) {
  const end = Math.min(section.endLine, doc.lineCount - 1);
  for (let i = section.startLine; i <= end; i++) {
    if (TASK.test(stripQuotes(doc.lineAt(i).text))) return i;
  }
  return -1;
}

/**
 * Decide which line the bar attaches to, based on checklistProgress.anchorMode.
 * @param {TextEditor} editor
 * @param {Section} section
 * @returns {number}
 */
function resolveAnchor(editor, section) {
  const mode = cfg().get(
    "anchorMode",
    /** @type {"heading" | "cursor" | "viewport"} */ ("heading"),
  );

  if (mode === "cursor") {
    return Math.min(
      Math.max(editor.selection.active.line, section.startLine),
      section.endLine,
    );
  }

  if (mode === "viewport") {
    const top = editor.visibleRanges.length
      ? editor.visibleRanges[0].start.line
      : section.startLine;
    return Math.min(Math.max(top, section.startLine), section.endLine);
  }

  // 'heading' — fall back to the first task line for preamble sections.
  if (section.headingLine >= 0) return section.headingLine;
  return findFirstTaskLine(editor.document, section);
}

/**
 * Decorate one editor based on its own cursor. Returns null when nothing to show.
 * @param {TextEditor} editor
 * @returns {DecorationResult | null}
 */
function decorate(editor) {
  const section = sectionAt(
    sectionsFor(editor.document),
    editor.selection.active.line,
  );
  const minItems = cfg().get("minItems", 2);

  if (!section || section.total < minItems) {
    editor.setDecorations(decorationType, []);
    applied.delete(editor);
    return null;
  }

  const anchor = resolveAnchor(editor, section);
  if (anchor < 0) {
    editor.setDecorations(decorationType, []);
    applied.delete(editor);
    return null;
  }

  const barLength = cfg().get("barLength", 20);
  const key = `${section.headingLine}|${section.total}|${section.done}|${barLength}|${anchor}`;

  const prev = applied.get(editor);
  if (prev && prev.key === key) return prev;

  const label = formatLabel(section, barLength);

  // Anchor at END of line so 'after' content lands after the text, not before it.
  const col = editor.document.lineAt(anchor).text.length;
  const range = new vscode.Range(anchor, col, anchor, col);

  editor.setDecorations(decorationType, [
    { range, renderOptions: { after: { contentText: "  " + label } } },
  ]);

  /** @type {DecorationResult} */
  const result = { key, section, label };
  applied.set(editor, result);
  return result;
}

function refresh() {
  if (!enabled) {
    clearAll();
    return;
  }

  /** @type {DecorationResult | null} */
  let active = null;

  for (const editor of vscode.window.visibleTextEditors) {
    if (editor.document.languageId !== "markdown") {
      editor.setDecorations(decorationType, []);
      applied.delete(editor);
      continue;
    }

    const result = decorate(editor);
    if (editor === vscode.window.activeTextEditor) active = result;
  }

  if (active && cfg().get("showStatusBar", true)) {
    const pct = Math.round((active.section.done / active.section.total) * 100);
    const mini = buildBar(active.section.done, active.section.total, 10);

    statusItem.text = `$(checklist) ${active.section.title}: ${mini} ${pct}%`;
    statusItem.tooltip = active.label;
    statusItem.show();
  } else {
    statusItem.hide();
  }
}

function clearAll() {
  for (const editor of vscode.window.visibleTextEditors) {
    editor.setDecorations(decorationType, []);
  }
  applied = new WeakMap();
  statusItem.hide();
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(refresh, 120);
}

/** @param {ExtensionContext} context */
function activate(context) {
  enabled = cfg().get("enabled", true);
  decorationType = createDecorationType(cfg().get("color", ""));
  statusItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100,
  );

  context.subscriptions.push(decorationType, statusItem);

  context.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (e.textEditor.document.languageId === "markdown") schedule();
    }),

    // Drives 'viewport' anchor mode — without this the bar never follows scrolling.
    vscode.window.onDidChangeTextEditorVisibleRanges((e) => {
      if (e.textEditor.document.languageId === "markdown") schedule();
    }),

    vscode.window.onDidChangeActiveTextEditor(() => schedule()),

    vscode.window.onDidChangeVisibleTextEditors(() => schedule()),

    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.languageId !== "markdown") return;
      cache.delete(e.document.uri.toString());
      schedule();
    }),

    vscode.workspace.onDidCloseTextDocument((doc) => {
      cache.delete(doc.uri.toString());
    }),

    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration(CONFIG)) return;

      decorationType.dispose();
      decorationType = createDecorationType(cfg().get("color", ""));
      enabled = cfg().get("enabled", true);

      cache.clear();
      applied = new WeakMap();
      refresh();
    }),

    vscode.commands.registerCommand("checklistProgress.toggle", () => {
      const c = cfg();
      c.update(
        "enabled",
        !c.get("enabled", true),
        vscode.ConfigurationTarget.Global,
      );
    }),
  );

  refresh();
}

function deactivate() {
  if (timer) clearTimeout(timer);
}

module.exports = { activate, deactivate };
