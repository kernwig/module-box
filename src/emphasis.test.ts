import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEmphasis } from "./emphasis.ts";

/** Compact form: <b>/<i> tags around styled segments. */
const show = (line: string) =>
  parseEmphasis(line)
    .map(({ text, bold, italic }) => {
      const inner = italic ? `<i>${text}</i>` : text;
      return bold ? `<b>${inner}</b>` : inner;
    })
    .join("");

test("plain text is one unstyled segment", () => {
  assert.deepEqual(parseEmphasis("Swing Thru"), [
    { text: "Swing Thru", bold: false, italic: false },
  ]);
  assert.deepEqual(parseEmphasis(""), []);
});

test("bold, italic, and both", () => {
  assert.equal(show("Now **Circle to the right**, don’t"), "Now <b>Circle to the right</b>, don’t");
  assert.equal(show("*But Don't Make A Wave*"), "<i>But Don't Make A Wave</i>");
  assert.equal(show("***Swing***"), "<b><i>Swing</i></b>");
});

test("several spans on a line", () => {
  assert.equal(show("**Boys** run, *girls* trade"), "<b>Boys</b> run, <i>girls</i> trade");
});

test("nested spans", () => {
  assert.equal(show("**Heads *only* Star**"), "<b>Heads </b><b><i>only</i></b><b> Star</b>");
  assert.equal(show("*a **b** c*"), "<i>a </i><b><i>b</i></b><i> c</i>");
  assert.equal(show("*a**b*"), "<i>a**b</i>");
});

test("unpaired asterisks stay as text", () => {
  for (const line of [
    "Very Centers (two girls) 1/2 Trade*",
    "*Face Your Partner",
    "2 * 3 * 4",
    "* Boys Run",
    "**Boys Run",
    "****",
  ]) {
    assert.equal(show(line), line);
  }
  assert.equal(show("**Boys*"), "*<i>Boys</i>");
});

test("escaped asterisks are literal", () => {
  assert.equal(show("\\*Boys\\* Run"), "*Boys* Run");
});
