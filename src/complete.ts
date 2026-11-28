import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  completeFromList,
  ifNotIn,
  snippetCompletion as snip,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { Text } from "@codemirror/state";
import { SyntaxNode } from "@lezer/common";
import { moduleMembers, preludeFunctions, primitiveTypes, soacs } from "./prelude";

/// Snippets for the constructs people write most often in Futhark.
export const snippets: readonly Completion[] = [
  snip("def ${name} (${x}: ${i32}): ${i32} =\n\t${}", {
    label: "def",
    detail: "function",
    type: "keyword",
  }),
  snip("entry ${main} (${x}: ${i32}): ${i32} =\n\t${}", {
    label: "entry",
    detail: "entry point",
    type: "keyword",
  }),
  snip("let ${x} = ${value}\nin ${}", {
    label: "let",
    detail: "in",
    type: "keyword",
  }),
  snip("loop ${acc} = ${init} for ${i} < ${n} do\n\t${}", {
    label: "loop",
    detail: "for i < n",
    type: "keyword",
  }),
  snip("loop ${acc} = ${init} for ${x} in ${xs} do\n\t${}", {
    label: "loop",
    detail: "for x in xs",
    type: "keyword",
  }),
  snip("loop ${x} = ${init} while ${condition} do\n\t${}", {
    label: "loop",
    detail: "while",
    type: "keyword",
  }),
  snip("if ${condition} then ${} else ${}", {
    label: "if",
    detail: "then else",
    type: "keyword",
  }),
  snip("match ${x}\ncase ${pattern} -> ${}\ncase _ -> ${}", {
    label: "match",
    detail: "case",
    type: "keyword",
  }),
  snip("\\${x} -> ${}", {
    label: "\\",
    detail: "lambda",
    type: "keyword",
  }),
  snip("type ${name} = ${}", {
    label: "type",
    detail: "definition",
    type: "keyword",
  }),
  snip("module ${name} = {\n\t${}\n}", {
    label: "module",
    detail: "definition",
    type: "keyword",
  }),
];

const keywords = (
  "def let in if then else loop for while do match case type module open import " +
  "include local entry val with assert true false"
)
  .split(" ")
  .map((label) => ({ label, type: "keyword" }));

const builtins: Completion[] = [
  ...soacs.map((label) => ({ label, type: "function", detail: "SOAC" })),
  ...preludeFunctions.map((label) => ({ label, type: "function" })),
  ...primitiveTypes.map((label) => ({ label, type: "type" })),
];

const dontComplete = ["String", "Char", "LineComment", "Attribute"];

const Identifier = /^[\w']*$/;

// A word straight after a dot names a member of a module or a field of a
// record, and the sources for bare names have nothing useful to say there.
function afterDot(context: CompletionContext) {
  const word = context.matchBefore(/[\w']*/);
  const from = word ? word.from : context.pos;
  return from > 0 && context.state.sliceDoc(from - 1, from) == ".";
}

function afterHash(context: CompletionContext) {
  const word = context.matchBefore(/[\w']*/);
  const from = word ? word.from : context.pos;
  return from > 0 && context.state.sliceDoc(from - 1, from) == "#";
}

const fixedNames = completeFromList([...snippets, ...keywords, ...builtins]);

/// Keywords, snippets, the prelude's functions and the primitive types. It
/// offers nothing inside strings and comments, or after a dot.
export const futharkCompletion: CompletionSource = ifNotIn(dontComplete, (context) =>
  afterDot(context) || afterHash(context) ? null : fixedNames(context)
);

/// The members of a numeric module after its name and a dot: `i32.` offers
/// `sum` and `max`, and `f64.` offers `sqrt` too.
export const moduleCompletionSource: CompletionSource = ifNotIn(dontComplete, (context) => {
  const match = context.matchBefore(/\b[a-z][\w']*\.[\w']*/);
  if (!match) return null;
  const dot = match.text.indexOf(".");
  const members = moduleMembers[match.text.slice(0, dot)];
  if (!members) return null;
  return {
    from: match.from + dot + 1,
    options: members.map((label) => ({ label, type: "function" })),
    validFor: Identifier,
  };
});

/// The field names written in the file, after a record and a dot, as in
/// `queen.` or `(.` in a projection.
export const fieldCompletionSource: CompletionSource = ifNotIn(dontComplete, (context) => {
  const match = context.matchBefore(/([\w')\]]|^|\()\.[\w']*/);
  if (!match) return null;
  const before = context.state.doc.sliceString(0, match.from + match.text.indexOf("."));
  const qualifier = /([a-z][\w']*)$/.exec(before);
  if (qualifier && moduleMembers[qualifier[1]]) return null;
  const from = match.from + match.text.indexOf(".") + 1;
  const doc = context.state.doc;
  const seen = new Set<string>();
  const options: Completion[] = [];
  syntaxTree(context.state).iterate({
    enter(node) {
      if (node.name != "FieldName" || node.to == context.pos) return;
      const label = doc.sliceString(node.from, node.to);
      if (seen.has(label)) return;
      seen.add(label);
      options.push({ label, type: "property" });
    },
  });
  return options.length ? { from, options, validFor: Identifier } : null;
});

/// The constructors written in the file's sum types, after a `#`.
export const constructorCompletionSource: CompletionSource = ifNotIn(dontComplete, (context) => {
  const match = context.matchBefore(/#[\w']*/);
  if (!match) return null;
  const doc = context.state.doc;
  const seen = new Set<string>();
  const options: Completion[] = [];
  syntaxTree(context.state).iterate({
    enter(node) {
      if (node.name != "Constructor" || node.to == context.pos) return;
      const label = doc.sliceString(node.from, node.to);
      if (seen.has(label)) return;
      seen.add(label);
      options.push({ label, type: "enum" });
    },
  });
  return options.length ? { from: match.from, options, validFor: /^#?[\w']*$/ } : null;
});

// ── Names declared in the file ────────────────────────────────────────────────

type Def = (node: SyntaxNode, type: string) => void;

// The node names that hold a type. A name inside a type, such as the `x` in
// `(x: i64) -> [x]i32`, isn't a value in scope.
const typeNodes = new Set([
  "ReturnType", "FunctionType", "ArrayType", "UniqueType", "ExistentialType", "TypeApplication",
  "TupleType", "RecordType", "ParenthesizedType", "SumType", "TypeName", "QualifiedType",
]);

function patternVariables(node: SyntaxNode, def: Def) {
  if (node.name == "VariableDefinition") def(node, "variable");
  else if (typeNodes.has(node.name)) return;
  else for (let ch = node.firstChild; ch; ch = ch.nextSibling) patternVariables(ch, def);
}

function child(node: SyntaxNode, name: string, after = node.from) {
  for (let ch = node.firstChild; ch; ch = ch.nextSibling)
    if (ch.name == name && ch.from >= after) return ch;
  return null;
}

// The parameters of a function, written between its name and its `=`.
function parameters(node: SyntaxNode, name: SyntaxNode, end: number, def: Def) {
  for (let ch = name.nextSibling; ch && ch.from < end; ch = ch.nextSibling) {
    if (ch.name == "SizeParameter") {
      const size = ch.getChild("SizeName");
      if (size) def(size, "variable");
    } else if (ch.name != "TypeParameter" && ch.name != "ReturnType") {
      patternVariables(ch, def);
    }
  }
}

// What a declaration adds to the scope after it.
function declaration(node: SyntaxNode, def: Def) {
  switch (node.name) {
    case "LocalDeclaration":
      if (node.lastChild) declaration(node.lastChild, def);
      break;
    case "ValueDeclaration": {
      const name = node.getChild("DefName");
      const eq = child(node, "=");
      if (!name) break;
      const takesArguments = !!eq && name.nextSibling?.from != eq.from;
      def(name, takesArguments ? "function" : "variable");
      break;
    }
    case "TypeDeclaration": {
      const name = node.getChild("TypeDefinition");
      if (name) def(name, "type");
      break;
    }
    case "ModuleDeclaration":
    case "ModuleTypeDeclaration": {
      const name = node.getChild("ModuleDefinition");
      if (name) def(name, "namespace");
      break;
    }
  }
}

// What a node puts in scope for a cursor at `pos` inside it.
function scope(node: SyntaxNode, pos: number, def: Def) {
  switch (node.name) {
    case "Program":
    case "ModuleBody":
      // Futhark has no forward references, so a declaration is in scope after
      // it ends, and not inside itself.
      for (let ch = node.firstChild; ch && ch.to <= pos; ch = ch.nextSibling) declaration(ch, def);
      break;
    case "ValueDeclaration": {
      const name = node.firstChild?.nextSibling;
      const eq = child(node, "=");
      if (name && eq && pos >= eq.to) parameters(node, name, eq.from, def);
      break;
    }
    case "LetExpression": {
      const eq = child(node, "=");
      const value = eq?.nextSibling;
      if (!eq || pos < eq.to) break;
      const name = node.getChild("DefName");
      if (value && pos <= value.to) {
        // Inside the value, a local function sees its parameters.
        if (name) parameters(node, name, eq.from, def);
      } else if (name) {
        def(name, "function");
      } else {
        for (let ch = node.firstChild?.nextSibling; ch && ch.from < eq.from; ch = ch.nextSibling)
          if (ch.name != "VariableName") patternVariables(ch, def);
      }
      break;
    }
    case "LambdaExpression":
    case "MatchCase": {
      const arrow = child(node, "->");
      if (!arrow || pos < arrow.to) break;
      for (let ch = node.firstChild?.nextSibling; ch && ch.from < arrow.from; ch = ch.nextSibling)
        patternVariables(ch, def);
      break;
    }
    case "LoopExpression": {
      const pattern = node.firstChild?.nextSibling;
      if (!pattern) break;
      const form = child(node, "for") ?? child(node, "while");
      if (form && pos >= form.from) patternVariables(pattern, def);
      const doKw = child(node, "do");
      if (doKw && pos >= doKw.to) {
        const forKw = child(node, "for");
        const bound = forKw?.nextSibling;
        if (bound) patternVariables(bound, def);
      }
      break;
    }
  }
}

function namesInScope(doc: Text, inner: SyntaxNode, pos: number): Completion[] {
  const completions: Completion[] = [];
  const seen = new Set<string>();
  const def: Def = (n, type) => {
    const label = doc.sliceString(n.from, n.to);
    if (!label || seen.has(label)) return;
    seen.add(label);
    completions.push({ label, type });
  };
  for (let node: SyntaxNode | null = inner; node; node = node.parent) scope(node, pos, def);
  return completions;
}

/// Completes the names declared in the file that are in scope at the cursor:
/// the definitions above it, the parameters of the function it is in, and the
/// names bound by `let`, `loop`, `case` and lambdas around it.
export const localCompletionSource: CompletionSource = (
  context: CompletionContext
): CompletionResult | null => {
  const inner = syntaxTree(context.state).resolveInner(context.pos, -1);
  if (dontComplete.includes(inner.name) || afterDot(context) || afterHash(context)) return null;
  const word = context.matchBefore(/[\w']+/);
  if (!word && !context.explicit) return null;
  let options = namesInScope(context.state.doc, inner, context.pos);
  // The name being typed may be in the tree as a declaration of its own, and
  // offering it back as its own completion helps nobody.
  if (word) options = options.filter((o) => o.label != word.text);
  return { options, from: word ? word.from : context.pos, validFor: Identifier };
};
