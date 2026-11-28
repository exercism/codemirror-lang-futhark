# Futhark language support for CodeMirror

![NPM Version](https://img.shields.io/npm/v/@exercism/codemirror-lang-futhark)

This package gives the CodeMirror 6 editor a Lezer grammar for Futhark, with highlighting, indentation, folding and autocompletion.
Exercism uses it in the in-browser editor for the Futhark track.

⚠️ To ensure that the package can be integrated on the Exercism website, don't change the packages' versions:

```json
"@codemirror/language": "^6.10.1",
"@lezer/highlight": "^1.2.0",
"@lezer/lr": "^1.4.0"
```

## Install

- NPM: `npm install @exercism/codemirror-lang-futhark`
- Yarn: `yarn add @exercism/codemirror-lang-futhark`
- Bun: `bun add @exercism/codemirror-lang-futhark`

## Usage

```js
import { EditorView, basicSetup } from "codemirror";
import { futhark } from "@exercism/codemirror-lang-futhark";

new EditorView({
  extensions: [basicSetup, futhark()],
  parent: document.body,
});
```

## What it does

- It highlights keywords, strings, characters, numbers, comments, attributes, definitions, function calls, types, constructors, record fields and operators.
- It indents a new line under `=`, `->`, `then`, `else`, `do`, `in`, an open bracket or a trailing operator.
  It lines `in` up with its `let`, `then` and `else` with their `if`, and `case` with its `match`.
- It folds declarations, `let`, `if`, `loop` and `match` expressions, lambdas, modules, records, tuples and arrays.
- Its autocompletion offers:
  - keywords, and snippets for `def`, `entry`, `let ... in`, `loop` with `for i < n`, `for x in xs` and `while`, `if ... then ... else`, `match`, a lambda, `type` and `module`.
  - the prelude's functions, such as `map`, `reduce`, `scan`, `filter`, `iota`, `zip` and `length`, and the primitive types.
  - a numeric module's functions after its name and a dot, such as `i32.sum` or `f64.sqrt`.
  - the names declared in the file that are in scope at the cursor. These are the definitions above it, the parameters of the function it is in, and the names bound by `let`, `loop`, `case` and lambdas around it.
  - record field names after a dot, as in `queen.row`, and constructors after a `#`.

## How the grammar reads Futhark

Futhark has no layout rule, so the grammar reads a file as a run of declarations.
An `if`, `let`, `loop`, `match` or lambda runs as far to the right as it can.

Two things need the tokenizer in `src/tokens.ts`.

- A `[` straight after a name or a closing bracket indexes an array, as in `xs[i]`.
  A `[` after a space starts an array literal, so `f [1, 2]` passes an array to `f`.
- An operator is any run of operator characters, such as `+`, `|>` or a user's own `+++`.
  It takes its precedence from its first characters, as Futhark's parser does.

## Prerequisites

- [Bun](https://bun.sh/)

## Resources

- [CodeMirror](https://codemirror.net/docs/)
- [Lezer](https://lezer.codemirror.net/docs/guide/)
  - [Writing a Grammar](https://lezer.codemirror.net/docs/guide/#writing-a-grammar)
  - [Examples](https://lezer.codemirror.net/examples/)
  - [Existing grammar files](https://github.com/search?q=org%3Alezer-parser+path%3A%2F.grammar%24%2F&type=code)

## Structure

The repo's source files are defined in [TypeScript](https://www.typescriptlang.org/).

The repo is structured as follows:

```text
.
├── src
│   ├── index.ts (the language, highlighting, indentation and folding)
│   ├── complete.ts (the autocompletion)
│   ├── prelude.ts (the names Futhark's prelude puts in scope)
│   ├── tokens.ts (the tokenizer for index brackets and operators)
│   ├── syntax.grammar (the Lezer grammar)
│   ├── syntax.grammar.d.ts (the grammar typings)
│   └── syntax.grammar.terms.d.ts (the typings for the tokenizer's terms)
├── test
│   ├── cases (grammar test cases)
│   │   └ *.txt (test case)
│   ├── grammar.test.ts (grammar tests)
│   ├── completion.test.ts (completion tests)
│   └── editor.test.ts (highlighting, indentation and folding tests)
├── index.html (dev server file)
├── rollup.config.js (bundling config)
├── tsconfig.json (typescript config)
└── vite.config.js (vite dev server config)
```

## Setup

Run `bun install` to install all dependencies.

## Developing

To help with development, run `bun run dev`.
This will start a [Vite](https://vite.dev/) dev server (usually at http://localhost:5173/) that renders the `index.html` file.
The `#editor` element gets populated with some sample source code of your choosing and then it will get transformed by the grammar defined in `src/syntax.grammar`.
Any changes to the grammar will auto-refresh the dev server's rendered contents.

## Testing

The `test/cases` directory holds the grammar tests, and `test/completion.test.ts` and `test/editor.test.ts` test the completion, highlighting, indentation and folding.
The grammar uses the tokenizer in `src/tokens.ts`, so the tests use the built package.
Run `bun run test` to build it and run the tests.

Note: test (case) files should be relatively small and focus on a single aspect of a grammar.

## Publishing

Run `bun publish` to publish the plugin to NPM.
