<p align="center">
  <img src="https://raw.githubusercontent.com/melvinquick/markdown_checklist_progress_bar/main/images/markdown_checklist_progress_bar-256.png" alt="Markdown Checklist Progress Bar Logo" />
</p>

<div align="center">
  <a href="https://github.com/melvinquick/markdown_checklist_progress_bar#about">About</a> | 
  <a href="https://github.com/melvinquick/markdown_checklist_progress_bar#installation">Installation</a> | 
  <a href="https://github.com/melvinquick/markdown_checklist_progress_bar#useful-information">Useful Information</a>
</div>

<br>

<p align="center"><a href="https://github.com/melvinquick/markdown_checklist_progress_bar"><img src="https://img.shields.io/badge/GitHub-21262D?style=for-the-badge&labelColor=21262D&logo=github&logoColor=FFFFFF&color=21262D" alt="GitHub"></a>&nbsp;&nbsp;<a href="https://ko-fi.com/melvinquick"><img src="https://img.shields.io/badge/Ko--fi-FFA657?style=for-the-badge&labelColor=FFA657&logo=kofi&logoColor=FFFFFF&color=FFA657" alt="Ko-fi"></a>&nbsp;&nbsp;<a href="https://github.com/sponsors/melvinquick"><img src="https://img.shields.io/badge/GitHub%20Sponsors-D2A8FF?style=for-the-badge&labelColor=D2A8FF&logo=githubsponsors&logoColor=FFFFFF&color=D2A8FF" alt="GitHub Sponsors"></a></p>

<br>

> **Disclaimer**: This is _almost_ fully written with AI. I have no javascript knowledge to speak of as I mostly work in Python and various Shell Languages. Please use at your own risk. I made this to solve a problem I personally was having and wanted a resolution to.

## About

GitHub Flavored Markdown gives you a checkbox per line. What it doesn't give you is any idea how far through the list you are. I got tired of counting rows to work out that I was 29% through a 190-item queue, so I wrote the thing that tells me.

It's deliberately small. The bar renders as an editor decoration, so nothing is written to your file — no markers to maintain, no diff noise, no risk of the tool corrupting the thing it's measuring. Move your cursor into a section and the bar appears next to its heading. Move out, and it's gone.

### Features

✅ Inline progress bar for the checklist in the section your cursor is in  
✅ Per-section counts, delimited by ATX headings  
✅ Three anchor modes: heading, cursor, and viewport  
✅ Status bar readout that stays visible while you scroll  
✅ Nothing written to your markdown file — the bar is a decoration  
✅ Recognises `-`, `*`, `+`, and ordered list checkboxes, including nested and blockquoted items  
✅ Fenced code blocks are ignored, so examples don't skew your totals  
✅ Configurable bar length, colour, and minimum item count

## Installation

Install from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=melvinquick.markdown-checklist-progress-bar), or search **Markdown Checklist Progress Bar** in the Extensions view (`Ctrl+Shift+X`).

To build and install from source:

```bash
pnpm install
pnpm run package
```

`vsce` prints the packaged filename when it finishes. It's derived from the `name` and `version` fields in `package.json`, so it always reads `markdown-checklist-progress-bar-<version>.vsix`. Install the file that was just produced:

```bash
code --install-extension markdown-checklist-progress-bar-*.vsix --force
```

`--force` is required when reinstalling over a copy of the same version — otherwise VS Code treats it as already installed and does nothing. Reload the window afterwards for the new build to load.

If you'd rather not use the CLI, **Extensions → `…` → Install from VSIX…** does the same thing.

## Useful Information

### Sections

A section begins at an ATX heading (`#` through `######`) and runs until the next heading of any level. Each section counts only its own checkboxes — a `###` subsection does not roll up into its parent `##`.

If a file has no headings at all, the whole document is treated as a single section and the bar attaches to the first checklist line.

### Anchor Modes

| Mode       | Behaviour                                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `heading`  | Pins the bar to the section heading. Stable, but scrolls out of view on long sections.                                                  |
| `cursor`   | Follows the line your cursor is on. Always visible while you work.                                                                      |
| `viewport` | Re-anchors to the top visible line, keeping the bar on screen while you scroll within the section. Hides once the section scrolls past. |

Set it under **Settings > Extensions > Markdown Checklist Progress Bar**, or directly in `settings.json`:

```json
"checklistProgress.anchorMode": "viewport"
```

> VS Code has no floating overlay in the text editor, so `viewport` mode re-anchors the decoration as you scroll rather than holding a truly fixed position. It moves between lines. The status bar readout is the only element that never moves at all.

### Settings

| Setting                           | Default   | Description                                                |
| --------------------------------- | --------- | ---------------------------------------------------------- |
| `checklistProgress.enabled`       | `true`    | Show the progress bar.                                     |
| `checklistProgress.anchorMode`    | `heading` | `heading`, `cursor`, or `viewport`.                        |
| `checklistProgress.barLength`     | `20`      | Number of cells in the bar.                                |
| `checklistProgress.countNested`   | `true`    | Count nested checklist items.                              |
| `checklistProgress.minItems`      | `2`       | Hide the bar for sections with fewer items.                |
| `checklistProgress.showStatusBar` | `true`    | Status bar summary with its own compact bar.               |
| `checklistProgress.color`         | `""`      | Bar colour; empty uses the theme's dimmed CodeLens colour. |

### Commands

- **Checklist Progress: Toggle** — turn the decoration on or off without opening settings.

### What Counts as a Checklist Item

The parser recognises GFM task list syntax:

```markdown
- [x] Checked item
- [ ] Unchecked item

* [x] Asterisk bullet (plus bullet also works)

1. [x] Ordered list
   > - [ ] Blockquoted
```

Nested items are counted when `countNested` is enabled. Anything inside a fenced code block (backticks or tildes) is ignored, so a checklist in a documentation example won't skew your totals.
