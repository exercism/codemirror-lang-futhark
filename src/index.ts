import { parser } from "./syntax.grammar";
import {
  LRLanguage,
  LanguageSupport,
  foldInside,
  foldNodeProp,
  indentService,
  syntaxTree,
} from "@codemirror/language";
import { styleTags, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { SyntaxNode } from "@lezer/common";
import {
  constructorCompletionSource,
  fieldCompletionSource,
  futharkCompletion,
  localCompletionSource,
  moduleCompletionSource,
  snippets,
} from "./complete";

// Folding a declaration or block keeps its first line in view, which is the
// line that says what was folded away.
function foldBody(node: SyntaxNode, state: EditorState) {
  const line = state.doc.lineAt(node.from);
  return node.to > line.to ? { from: line.to, to: node.to } : null;
}

// A line that ends by opening something is followed by one indented under it.
const opensBlock =
  /(=|->|\bthen|\belse|\bdo|\bin|\(|\[|\{|,|\|>|<\||\+\+|&&|\|\||[-+*\/%])$/;

// These words line up with the start of the expression they belong to: `in`
// with its `let`, `then` and `else` with their `if`, and `case` with its
// `match`.
const closers: { [word: string]: string } = {
  in: "LetExpression",
  then: "IfExpression",
  else: "IfExpression",
  case: "MatchExpression",
};

function columnOf(state: EditorState, pos: number) {
  return pos - state.doc.lineAt(pos).from;
}

const indentFuthark = indentService.of((context, pos) => {
  const state = context.state;
  const tree = syntaxTree(state);
  const inside = tree.resolveInner(pos, -1).name;
  if (inside == "String" || inside == "LineComment") return null;

  const rest = state.doc.sliceString(pos, Math.min(state.doc.length, pos + 40));
  const word = /^\s*(in|then|else|case)\b/.exec(rest);
  if (word) {
    const at = pos + word[0].length - word[1].length;
    let node: SyntaxNode | null = tree.resolveInner(at, 1);
    while (node && (node.name != closers[word[1]] || node.from >= at)) node = node.parent;
    if (node) return word[1] == "in" ? columnOf(state, node.from) : context.lineIndent(node.from);
  }

  let line = context.lineAt(pos, -1);
  while (!/\S/.test(line.text) && line.from > 0) line = context.lineAt(line.from - 1, -1);
  if (!/\S/.test(line.text)) return 0;
  const code = line.text.replace(/\s*--.*$/, "").trimEnd();
  const base = context.lineIndent(line.from);
  if (opensBlock.test(code)) return base + context.unit;
  return base;
});

export const futharkLanguage = LRLanguage.define({
  name: "futhark",
  parser: parser.configure({
    props: [
      foldNodeProp.add({
        "ValueDeclaration TypeDeclaration ModuleDeclaration ModuleTypeDeclaration": foldBody,
        "LetExpression IfExpression LoopExpression MatchExpression MatchCase LambdaExpression": foldBody,
        "ModuleBody SignatureBody Record RecordType RecordPattern ArrayExpression Tuple": foldInside,
      }),
      styleTags({
        "def let entry val": t.definitionKeyword,
        "type module": t.definitionKeyword,
        "open import include local": t.moduleKeyword,
        "if then else match case loop for while do in with assert": t.controlKeyword,
        "true false": t.bool,
        Number: t.integer,
        Float: t.float,
        FieldNumber: t.integer,
        String: t.string,
        Char: t.character,
        LineComment: t.lineComment,
        Attribute: t.meta,
        "\"???\"": t.keyword,
        Wildcard: t.atom,
        DefName: t.definition(t.function(t.variableName)),
        "OperatorName/...": t.definition(t.operator),
        VariableDefinition: t.definition(t.variableName),
        "Callee/VariableName": t.function(t.variableName),
        "Callee/FieldExpression/FieldName": t.function(t.variableName),
        VariableName: t.variableName,
        FieldName: t.propertyName,
        "TypeName TypeVariable": t.typeName,
        TypeDefinition: t.definition(t.typeName),
        SizeName: t.variableName,
        ModuleName: t.namespace,
        ModuleDefinition: t.definition(t.namespace),
        Constructor: t.className,
        "PipeRightOp PipeLeftOp": t.operator,
        "OrOp AndOp": t.logicOperator,
        CompareOp: t.compareOperator,
        "BitOp ShiftOp": t.bitwiseOperator,
        "PlusOp TimesOp PowerOp": t.arithmeticOperator,
        "QualifiedOperator/...": t.operator,
        '"-" "!" "`" ".." "..." "..<" "..>" "\\\\" "|" "*" "?" "^" "~" "<"': t.operator,
        '"=" "->"': t.definitionOperator,
        '":" ":>"': t.typeOperator,
        '"," "."': t.separator,
        "( )": t.paren,
        "[ ] IndexOpen": t.squareBracket,
        "{ }": t.brace,
      }),
    ],
  }),
  languageData: {
    commentTokens: { line: "--" },
    closeBrackets: { brackets: ["(", "[", "{", '"'] },
    indentOnInput: /^\s*(in|then|else|case)$/,
  },
});

/// Futhark language support, with completion for keywords, snippets, the
/// prelude and the names declared in the file.
export function futhark() {
  return new LanguageSupport(futharkLanguage, [
    indentFuthark,
    futharkLanguage.data.of({ autocomplete: futharkCompletion }),
    futharkLanguage.data.of({ autocomplete: moduleCompletionSource }),
    futharkLanguage.data.of({ autocomplete: fieldCompletionSource }),
    futharkLanguage.data.of({ autocomplete: constructorCompletionSource }),
    futharkLanguage.data.of({ autocomplete: localCompletionSource }),
  ]);
}

export {
  parser,
  snippets,
  futharkCompletion,
  moduleCompletionSource,
  fieldCompletionSource,
  constructorCompletionSource,
  localCompletionSource,
};
