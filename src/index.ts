import { parser } from "./syntax.grammar";
import { LRLanguage, LanguageSupport } from "@codemirror/language";

export const futharkLanguage = LRLanguage.define({
  name: "futhark",
  parser,
  languageData: { commentTokens: { line: "--" } },
});

export function futhark() {
  return new LanguageSupport(futharkLanguage);
}
