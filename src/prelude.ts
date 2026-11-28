// The names Futhark's prelude puts in scope in every file, taken from
// https://github.com/diku-dk/futhark/tree/master/prelude.

/// Second-order array combinators, the functions that do the parallel work.
export const soacs = [
  "map", "map1", "map2", "map3", "map4", "map5",
  "reduce", "reduce_comm", "reduce_by_index", "reduce_by_index_2d", "reduce_by_index_3d",
  "hist", "scan", "exscan", "filter", "partition", "partition2",
  "scatter", "scatter_2d", "scatter_3d", "spread", "flatmap", "all", "any",
];

export const preludeFunctions = [
  // array.fut
  "length", "null", "head", "last", "tail", "init", "take", "drop", "sized", "split",
  "reverse", "concat", "iota", "indices", "rotate", "replicate", "rep", "copy", "manifest",
  "flatten", "flatten_3d", "flatten_4d", "unflatten", "unflatten_3d", "unflatten_4d",
  "transpose", "and", "or", "foldl", "foldr", "tabulate", "tabulate_2d", "tabulate_3d",
  // zip.fut
  "zip", "zip2", "zip3", "zip4", "zip5", "unzip", "unzip2", "unzip3", "unzip4", "unzip5",
  // functional.fut
  "flip", "curry", "uncurry", "const", "id", "iterate", "iterate_until", "iterate_while",
  // ad.fut
  "jvp", "vjp", "jvp2", "vjp2",
  // prelude.fut
  "r32", "t32", "r64", "t64", "not", "opaque", "trace", "break",
];

export const primitiveTypes = [
  "i8", "i16", "i32", "i64", "u8", "u16", "u32", "u64", "f16", "f32", "f64", "bool",
];

const fromPrim = ["i8", "i16", "i32", "i64", "u8", "u16", "u32", "u64", "f16", "f32", "f64", "bool"];

const numeric = [
  ...fromPrim,
  "to_i64", "neg", "max", "min", "abs", "sgn", "highest", "lowest",
  "sum", "product", "maximum", "minimum",
];

const integral = [
  ...numeric,
  "not", "num_bits", "get_bit", "set_bit", "popc", "mul_hi", "mad_hi", "clz", "ctz",
];

const float = [
  ...numeric,
  "recip", "from_fraction", "to_f64", "sqrt", "rsqrt", "cbrt", "exp",
  "sin", "cos", "tan", "sinpi", "cospi", "tanpi", "asin", "acos", "atan",
  "asinpi", "acospi", "atanpi", "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
  "atan2", "atan2pi", "hypot", "gamma", "lgamma", "erf", "erfc", "lerp",
  "log", "log2", "log10", "log1p", "ceil", "floor", "trunc", "round", "mad", "fma",
  "isinf", "isnan", "inf", "nan", "pi", "e",
  "from_bits", "to_bits", "num_bits", "get_bit", "set_bit", "epsilon", "nextafter",
  "ldexp", "copysign",
];

/// The members of each numeric module, as in `i32.sum` and `f64.sqrt`.
export const moduleMembers: { [module: string]: string[] } = {
  i8: integral, i16: integral, i32: integral, i64: integral,
  u8: integral, u16: integral, u32: integral, u64: integral,
  f16: float, f32: float, f64: float,
  bool: fromPrim,
};
