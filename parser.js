"use strict";

/**
 * @typedef {object} Section
 * @property {number} headingLine   0-based heading line; -1 for the preamble
 * @property {number} headingLevel  0 for the preamble
 * @property {string} title
 * @property {number} startLine     0-based, inclusive
 * @property {number} endLine       0-based, inclusive
 * @property {number} total
 * @property {number} done
 */

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const TASK = /^(\s*)([-*+]|\d+[.)])\s+\[([ xX])\]/;
const FENCE = /^\s*(`{3,}|~{3,})/;

/**
 * Strip blockquote markers so "> - [ ]" is recognised.
 * @param {string} line
 * @returns {string}
 */
function stripQuotes(line) {
  return line.replace(/^\s*(?:>\s?)+/, "");
}

/**
 * Split a markdown document into heading-delimited sections and count
 * the task-list checkboxes in each.
 *
 * @param {string[]} lines
 * @param {{ countNested?: boolean }} [options]
 * @returns {Section[]}
 */
function parseSections(lines, options) {
  const countNested = !options || options.countNested !== false;

  /** @type {Section[]} */
  const out = [];

  /** @type {Section} */
  let cur = {
    headingLine: -1,
    headingLevel: 0,
    title: "(top)",
    startLine: 0,
    endLine: lines.length - 1,
    total: 0,
    done: 0,
  };

  let inFence = false;
  let fenceChar = "";

  /** @param {number} endLine */
  const close = (endLine) => {
    cur.endLine = endLine;
    out.push(cur);
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];

    // Fence tracking: nothing inside a fence is a heading or a task.
    const fence = raw.match(FENCE);
    if (fence) {
      const ch = fence[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;

    const h = raw.match(HEADING);
    if (h) {
      close(i - 1);
      cur = {
        headingLine: i,
        headingLevel: h[1].length,
        title: h[2],
        startLine: i,
        endLine: i,
        total: 0,
        done: 0,
      };
      continue;
    }

    const t = stripQuotes(raw).match(TASK);
    if (t) {
      const indent = t[1].replace(/\t/g, "    ").length;
      if (countNested || indent === 0) {
        cur.total++;
        if (t[3] !== " ") cur.done++;
      }
    }
  }

  close(lines.length - 1);
  return out.filter((s) => s.headingLine >= 0 || s.total > 0);
}

/**
 * The section whose line range contains `line`.
 * @param {Section[]} sections
 * @param {number} line
 * @returns {Section | undefined}
 */
function sectionAt(sections, line) {
  /** @type {Section | undefined} */
  let found;
  for (const s of sections) {
    if (line >= s.startLine && line <= s.endLine) found = s;
  }
  return found;
}

module.exports = { parseSections, sectionAt, stripQuotes, TASK };
