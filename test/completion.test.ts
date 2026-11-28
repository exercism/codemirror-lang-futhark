// These tests put the cursor at the `‸` in each snippet of code and ask every
// completion source the language provides what it would offer there.

import { expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { futhark } from "../dist/index.js";

async function labelsAt(code: string, explicit = false) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  // A new state parses for a short time and then stops, which on a busy machine
  // leaves the tree unfinished. This finishes the parse, and the empty
  // transaction hands the finished tree to the state.
  const created = EditorState.create({ doc, extensions: [futhark()] });
  ensureSyntaxTree(created, doc.length, 5000);
  const state = created.update({}).state;
  const context = new CompletionContext(state, pos, explicit);
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos);
  const labels: string[] = [];
  for (const source of sources) {
    const result = (await source(context)) as CompletionResult | null;
    if (result) for (const option of result.options) labels.push(option.label);
  }
  return labels;
}

async function offers(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).toContain(name);
}

async function withholds(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).not.toContain(name);
}

test("keywords and snippets are offered", async () => {
  await offers("de‸", "def");
  await offers("def f = l‸", "let", "loop", "length", "last");
  await offers("def f = i‸", "if", "iota", "indices", "i32");
  await offers("def f = ma‸", "match", "map", "map2");
  await offers("ty‸", "type");
  await offers("mo‸", "module");
});

test("SOACs and prelude functions are offered", async () => {
  await offers("def f xs = re‸", "reduce", "reduce_by_index", "replicate", "reverse");
  await offers("def f xs = sc‸", "scan", "scatter");
  await offers("def f xs = z‸", "zip", "zip3");
  await offers("def f xs = fi‸", "filter");
});

test("primitive types are offered", async () => {
  await offers("def f (x: i‸", "i32", "i64");
  await offers("def f (x: f‸", "f32", "f64");
});

test("a numeric module offers its members after a dot", async () => {
  await offers("def f xs = i32.‸", "sum", "max", "popc", "i64");
  await offers("def f x = f64.sq‸", "sqrt");
  await withholds("def f xs = i32.‸", "map", "def", "sqrt");
});

test("field names are offered after a record and a dot", async () => {
  await offers("type q = {row: i32, column: i32}\ndef f (q: q) = q.‸", "row", "column");
  await withholds("type q = {row: i32}\ndef f (q: q) = q.‸", "map");
});

test("constructors are offered after a hash", async () => {
  await offers("type d = #north | #south\ndef f = #‸", "#north", "#south");
});

test("top-level definitions are offered after they are declared", async () => {
  await offers("def double (x: i32) = x * 2\n\ndef main = dou‸", "double");
  await offers("type point = (i32, i32)\ndef f (p: po‸", "point");
  await withholds("def main = lim‸\n\ndef limit = 10", "limit");
});

test("a function's parameters are offered in its body only", async () => {
  await offers("def area (width: i32) (height: i32) = wid‸", "width", "height");
  await withholds("def area (width: i32) = width\ndef g = wid‸", "width");
  await offers("def f [size] (xs: [size]i32) = si‸", "size");
});

test("let names are offered after their definition", async () => {
  await offers("def f =\n  let total = 1\n  in tot‸", "total");
  await offers("def f =\n  let (alpha, beta) = (1, 2)\n  let c = al‸", "alpha", "beta");
  await withholds("def f =\n  let total = tot‸", "total");
  await offers("def f =\n  let g (yval: i32) = yv‸", "yval");
  await withholds("def f =\n  let g (yval: i32) = yval\n  in yv‸", "yval");
  await offers("def f =\n  let twice (yval: i32) = yval\n  in tw‸", "twice");
});

test("loop, lambda and case names are offered inside them", async () => {
  await offers("def f n = loop acc = 0 for i < n do ac‸", "acc", "i");
  await offers("def f xs = loop acc = 0 for item in xs do it‸", "item", "acc");
  await offers("def f xs = map (\\elem -> el‸) xs", "elem");
  await withholds("def f xs = map (\\elem -> elem) xs + el‸", "elem");
  await offers("def f d = match d\n  case #some value -> val‸", "value");
});

test("nothing is offered inside strings and comments", async () => {
  await withholds('def f = "ma‸"', "map");
  await withholds("-- ma‸", "map");
  await withholds("def total = 1\n-- tot‸", "total");
});
