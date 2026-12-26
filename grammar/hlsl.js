// Vendored from https://github.com/grammar-grove/tree-sitter-hlsl (grammar.js) ~keep
// at 7aa18e67873cb20fb7b6ef7077f4503c06dacc9e by grammar-grove's grammars:sync. Do not edit: change grammar.js. ~keep
// Copyright (c) 2014 Max Brunsfield ~keep
// Copyright (c) 2014 Max Brunsfeld ~keep
// Copyright (c) 2022 Stephan Seitz ~keep
// Copyright (c) 2026 Grammar Grove contributors ~keep
// MIT license, see ../LICENSE. ~keep

import CPP from "./grammar/cpp.js";

export default grammar(CPP, {
  name: "hlsl",

  conflicts: ($, original) =>
    original.concat([
      [$._macro_modifier, $.type_specifier, $.expression],
      [$.pointer_declarator, $.abstract_pointer_declarator],
      [$._inner_macro_modifier, $._field_declarator],
      [$._inner_macro_modifier, $._declarator],
      [$._inner_macro_modifier, $.expression],
      [$._inner_macro_modifier, $._declarator, $.expression],
      [$._declaration_specifiers],
      [$._macro_modifier, $.sized_type_specifier],
      [$._macro_modifier, $._declarator, $.type_specifier],
      [$._macro_modifier, $.type_specifier],
      [$.function_declarator],
      [$._block_item, $.initializer_list],
      [$.preproc_else_in_enumerator_list, $.preproc_else_in_enumerator_list_no_comma],
      [$.preproc_ifdef_in_enumerator_list, $.preproc_ifdef_in_enumerator_list_no_comma],
      [$._declaration_modifiers, $._empty_declaration],
      [$.hlsl_attribute, $.subscript_designator],
      [$.expression, $.explicit_object_parameter_declaration],
      [$._declaration_modifiers, $.hlsl_parameter_modifier],
    ]),

  rules: {
    _top_level_item: ($, original) => choice(original, $.cbuffer_specifier),

    function_definition: ($, original) => seq(repeat($.hlsl_attribute), original),
    function_declarator: ($, original) => seq(original, optional($.semantics)),

    // C's declaration, with a semantic or register binding after a declarator
    declaration: ($) =>
      seq(
        $._declaration_specifiers,
        commaSep1(
          field(
            "declarator",
            choice(
              seq(
                optional($.ms_call_modifier),
                $._declarator,
                optional($.gnu_asm_expression),
                optional(alias(seq(":", $.expression), $.semantics)),
              ),
              $.init_declarator,
            ),
          ),
        ),
        ";",
      ),

    // C's list in its comma-separated form: the static precedence it carries in C
    // takes `{ a(), b(); }` for an initializer list under the C++ rules
    initializer_list: ($) =>
      seq(
        "{",
        optional(commaSep1(seq(repeat($.preproc_call), choice($.initializer_pair, $.expression, $.initializer_list)))),
        optional(","),
        repeat($.preproc_call),
        "}",
      ),

    _declaration_modifiers: ($, original) => choice("in", "out", "inout", $.qualifiers, original),

    type_qualifier: ($, original) =>
      choice("row_major", "column_major", "globallycoherent", "snorm", "unorm", original),

    parameter_declaration: ($, original) =>
      seq(repeat($.hlsl_attribute), repeat($.hlsl_parameter_modifier), original, optional($.semantics)),

    semantics: ($) => seq(":", $.identifier),

    // C's unnamed bit-field, `uint : 31;`, which the C++ rule leaves out
    field_declaration: ($, original) => choice(original, seq($._declaration_specifiers, $.bitfield_clause, ";")),

    _non_case_statement: ($, original) => choice($.discard_statement, $.cbuffer_specifier, original),

    if_statement: ($, original) => seq(repeat($.hlsl_attribute), original),
    while_statement: ($, original) => seq(repeat($.hlsl_attribute), original),

    discard_statement: (_) => seq("discard", ";"),
    hlsl_parameter_modifier: (_) => choice("in", "out", "inout", "payload", "vertices", "indices", "primitives"),
    // Qualifiers that shaders also use as ordinary names, as in `Sample sample = ...`
    _contextual_keyword: (_) => choice("sample", "linear", "point", "line", "triangle", "lineadj", "triangleadj"),

    // ... so they qualify only ahead of the type; after it they are the declared name
    // At most two macros (`A_STATIC`) annotate each side, as in C
    _declaration_specifiers: ($) =>
      seq(
        // A contextual keyword qualifies only ahead of any macro: `Sample sample` declares `sample`
        repeat(choice($._declaration_modifiers, alias($._contextual_keyword, $.qualifiers))),
        annotated($._declaration_modifiers, $._macro_modifier),
        field("type", $.type_specifier),
        annotated($._declaration_modifiers, $._inner_macro_modifier),
      ),

    _expression_not_binary: ($, original) => choice(original, alias($._contextual_keyword, $.identifier)),

    qualifiers: ($) =>
      choice("precise", "shared", "groupshared", "uniform", "centroid", "noperspective", "nointerpolation"),

    // `: register(b0)` needs a name; a constant buffer has no base classes
    cbuffer_specifier: ($) =>
      prec.right(
        seq(
          choice("cbuffer", "tbuffer"),
          optional($.attribute_declaration),
          choice(
            field("name", $._class_name),
            seq(
              field("name", $._class_name),
              optional(alias($._register_binding, $.semantics)),
              field("body", $.field_declaration_list),
            ),
            field("body", $.field_declaration_list),
          ),
        ),
      ),

    _register_binding: ($) => seq(":", $.call_expression),

    hlsl_attribute: ($) => seq("[", $.expression, "]"),

    for_statement: ($, original) => seq(repeat($.hlsl_attribute), original),
    switch_statement: ($, original) => seq(repeat($.hlsl_attribute), original),
    do_statement: ($, original) => seq(repeat($.hlsl_attribute), original),
    export_declaration: ($, original) => seq(repeat($.hlsl_attribute), original),

    // C++'s, also taking the single brackets of `struct [raypayload] P`
    _class_declaration: ($) =>
      seq(
        repeat(choice($.attribute_specifier, $.alignas_qualifier)),
        optional($.ms_declspec_modifier),
        repeat(choice($.attribute_declaration, $.hlsl_attribute)),
        $._class_declaration_item,
      ),

    // Payload fields carry one access qualifier per direction: `: read(caller) : write(miss)`
    bitfield_clause: ($) => prec.right(repeat1(seq(":", $.expression))),
  },
});

function commaSep1(rule) {
  return seq(rule, repeat(seq(",", rule)));
}

/**
 * Modifiers with at most two macro annotations among them.
 *
 * @param {any} modifier
 *
 * @param {any} macro
 *
 * @returns {SeqRule}
 */
function annotated(modifier, macro) {
  return seq(repeat(modifier), optional(seq(macro, repeat(modifier), optional(seq(macro, repeat(modifier))))));
}
