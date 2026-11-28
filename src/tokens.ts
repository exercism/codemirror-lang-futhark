import { ExternalTokenizer } from "@lezer/lr";
import {
  IndexOpen,
  PipeRightOp,
  PipeLeftOp,
  OrOp,
  AndOp,
  CompareOp,
  BitOp,
  ShiftOp,
  PlusOp,
  TimesOp,
  PowerOp,
} from "./syntax.grammar.terms";

const bracket = 91; // [

// A name may end in a prime, as in `acc'`, and a string can be indexed too.
function endsAtom(ch: number) {
  return (
    (ch >= 48 && ch <= 57) || // 0-9
    (ch >= 65 && ch <= 90) || // A-Z
    (ch >= 97 && ch <= 122) || // a-z
    ch == 95 || // _
    ch == 39 || // '
    ch == 41 || // )
    ch == 93 || // ]
    ch == 34 // "
  );
}

/// `xs[i]` indexes `xs`, and `f [1, 2]` applies `f` to an array. The only
/// difference is the space, so a `[` straight after a name or a closing bracket
/// is an index wherever an index may go.
export const indexOpen = new ExternalTokenizer((input, stack) => {
  if (input.next != bracket || !endsAtom(input.peek(-1))) return;
  if (stack.canShift(IndexOpen)) input.acceptToken(IndexOpen, 1);
});

const operatorChars = "+-*/%=!><|&^";

function isOperatorChar(ch: number) {
  return ch >= 0 && operatorChars.includes(String.fromCharCode(ch));
}

// Futhark gives an operator the precedence of its first characters, so
// `+++` binds like `+` and `==>` binds like `==`.
function classify(op: string): number {
  if (op == "|>") return PipeRightOp;
  if (op == "<|") return PipeLeftOp;
  if (op.startsWith("||")) return OrOp;
  if (op.startsWith("&&")) return AndOp;
  if (op.startsWith("**")) return PowerOp;
  if (op.startsWith("<<") || op.startsWith(">>")) return ShiftOp;
  switch (op[0]) {
    case "+":
    case "-":
      return PlusOp;
    case "*":
    case "/":
    case "%":
      return TimesOp;
    case "&":
    case "^":
    case "|":
      return BitOp;
    default:
      return CompareOp;
  }
}

// The grammar reads these itself: `=` binds, `->` maps, and `-` and `!` may
// also stand before an expression.
const reserved = new Set(["=", "->", "-", "!"]);

/// Reads a run of operator characters as one operator. A `|` in a sum type, a
/// `*` before a unique type and the `<` in `for i < n` are left to the grammar,
/// because an operator can't go there.
export const operators = new ExternalTokenizer((input, stack) => {
  if (!isOperatorChar(input.next)) return;
  let op = "";
  for (let i = 0; isOperatorChar(input.peek(i)); i++) op += String.fromCharCode(input.peek(i));
  if (op.startsWith("--") || reserved.has(op)) return;
  const term = classify(op);
  if (stack.canShift(term)) input.acceptToken(term, op.length);
});
