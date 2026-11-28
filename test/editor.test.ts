// The grammar tests check the tree. These check what the tree is for: that the
// highlighter tags the right nodes, that new lines are indented, and that
// declarations and blocks fold.

import { expect, test } from "bun:test";
import { highlightTree, tagHighlighter, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, foldable, getIndentation, indentUnit } from "@codemirror/language";
import { futhark, futharkLanguage } from "../dist/index.js";

const probe = tagHighlighter([
  { tag: t.moduleKeyword, class: "module" },
  { tag: t.definitionKeyword, class: "definition" },
  { tag: t.controlKeyword, class: "control" },
  { tag: t.number, class: "number" },
  { tag: t.string, class: "string" },
  { tag: t.character, class: "char" },
  { tag: t.bool, class: "bool" },
  { tag: t.lineComment, class: "comment" },
  { tag: t.meta, class: "meta" },
  { tag: t.namespace, class: "namespace" },
  { tag: t.definition(t.function(t.variableName)), class: "defFunction" },
  { tag: t.definition(t.variableName), class: "defVariable" },
  { tag: t.function(t.variableName), class: "call" },
  { tag: t.variableName, class: "variable" },
  { tag: t.definition(t.typeName), class: "defType" },
  { tag: t.typeName, class: "type" },
  { tag: t.className, class: "constructor" },
  { tag: t.propertyName, class: "property" },
  { tag: t.operator, class: "operator" },
  { tag: t.definitionOperator, class: "defOperator" },
  { tag: t.typeOperator, class: "typeOperator" },
]);

function classes(code: string) {
  const tree = futharkLanguage.parser.parse(code);
  const found: { [text: string]: string } = {};
  highlightTree(tree, probe, (from, to, cls) => {
    found[code.slice(from, to)] = cls;
  });
  return found;
}

test("the highlighter tags each kind of token", () => {
  const code = [
    'import "lib/sorts"',
    "type direction = #north | #south",
    "#[inline]",
    "def score (xs: []u8): u8 = -- note",
    "  let total = i32.sum xs + 1.5f32 + 'c' + true",
    '  in if queen.row > 0 then reduce (+) 0 xs else "s"',
  ].join("\n");
  const found = classes(code);
  expect(found["import"]).toBe("module");
  expect(found['"lib/sorts"']).toBe("string");
  expect(found["type"]).toBe("definition");
  expect(found["direction"]).toBe("defType");
  expect(found["#north"]).toBe("constructor");
  expect(found["#[inline]"]).toBe("meta");
  expect(found["def"]).toBe("definition");
  expect(found["score"]).toBe("defFunction");
  expect(found["xs"]).toBe("variable");
  expect(found["u8"]).toBe("type");
  expect(found["i32"]).toBe("variable");
  expect(found["-- note"]).toBe("comment");
  expect(found["total"]).toBe("defVariable");
  expect(found["sum"]).toBe("call");
  expect(found["1.5f32"]).toBe("number");
  expect(found["'c'"]).toBe("char");
  expect(found["true"]).toBe("bool");
  expect(found["if"]).toBe("control");
  expect(found["queen"]).toBe("variable");
  expect(found["row"]).toBe("property");
  expect(found["reduce"]).toBe("call");
  expect(found["+"]).toBe("operator");
  expect(found["="]).toBe("defOperator");
  expect(found[":"]).toBe("typeOperator");
});

function indentAt(code: string) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  const state = EditorState.create({ doc, extensions: [futhark(), indentUnit.of("  ")] });
  ensureSyntaxTree(state, doc.length, 5000);
  return getIndentation(state.update({}).state, pos);
}

test("new lines are indented under a line that opens a block", () => {
  expect(indentAt("def f (x: i32) =\n‸")).toBe(2);
  expect(indentAt("def f (x: i32) =\n  let y = x\n‸")).toBe(2);
  expect(indentAt("def f xs =\n  loop acc = 0 for x in xs do\n‸")).toBe(4);
  expect(indentAt("def f xs =\n  xs\n  |>\n‸")).toBe(4);
  expect(indentAt("def f = 1\n‸")).toBe(0);
});

test("in, then, else and case line up with what they close", () => {
  expect(indentAt("def f =\n  let y = 1\n      ‸in y")).toBe(2);
  expect(indentAt("def f =\n  if c\n‸then 1 else 2")).toBe(2);
  expect(indentAt("def f =\n  if c then\n    1\n‸else 2")).toBe(2);
  expect(indentAt("def f d =\n  match d\n    ‸case _ -> 1")).toBe(2);
});

test("declarations and blocks fold", () => {
  const code = [
    "def f (xs: []i32) =",
    "  let total =",
    "    reduce (+) 0 xs",
    "  in match total",
    "     case 0 -> 1",
    "     case _ -> 2",
    "",
  ].join("\n");
  const state = EditorState.create({ doc: code, extensions: [futhark()] });
  ensureSyntaxTree(state, code.length, 5000);
  const s = state.update({}).state;
  expect(foldable(s, 0, s.doc.line(1).to)).not.toBeNull();
  expect(foldable(s, s.doc.line(2).from, s.doc.line(2).to)).not.toBeNull();
  expect(foldable(s, s.doc.line(4).from, s.doc.line(4).to)).not.toBeNull();
});
