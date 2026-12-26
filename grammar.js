import C from "./grammar/grammar/c.js";
import HLSL from "./grammar/hlsl.js";

const PREC = Object.assign(C.PREC, {
  IS: C.PREC.RELATIONAL + 1,
  AS: C.PREC.RELATIONAL + 1,
});

export default grammar(HLSL, {
  name: "slang",

  conflicts: ($, original) =>
    original
      .filter((s) => {
        if (s.length === 2) {
          const [l, r] = s;
          if (l.name === $.parameter_list.name && r.name === $.argument_list.name) {
            return false;
          }
        }
        return true;
      })
      .concat([
        [$._declaration_modifiers, $.declaration_list, $._empty_declaration],
        [$._declaration_modifiers, $._top_level_statement, $._empty_declaration],
        [$.function_definition, $.declaration, $._empty_declaration],
        [
          $.function_definition,
          $.declaration,
          $.if_statement,
          $.switch_statement,
          $.while_statement,
          $.do_statement,
          $.for_statement,
          $._empty_declaration,
          $.export_declaration,
        ],
        [$.placeholder_type_specifier, $.template_argument_list],
        [$.declaration_list, $.compound_statement],
        [$.type_specifier, $.compound_literal_expression, $._class_name],
        [$._macro_modifier, $.type_specifier, $.sized_type_specifier],
        [$._top_level_statement, $._empty_declaration],
        [$._declarator, $.type_hinted_declarator],
        [$.type_specifier, $.compound_literal_expression],
        [$.type_specifier, $._class_name],
        [$._declaration_specifiers, $.declaration_list],
        [$._declaration_specifiers, $._top_level_statement],
        [$.declaration_list, $._empty_declaration],
      ]),

  rules: {
    _top_level_item: (_, original) => original,
    _top_level_statement: ($, original) =>
      choice(
        original,
        $.import_statement,
        // Slang lets the `;` after a type be omitted
        seq(optional($.visibility_modifier), $.type_specifier),
      ),

    placeholder_type_specifier: ($) =>
      prec(1, seq(field("constraint", optional($.type_specifier)), choice("var", "let", "This"))),

    init_declarator: ($) =>
      seq(
        field("declarator", choice($._declarator, $.type_hinted_declarator)),
        "=",
        field("value", choice($.initializer_list, $.expression)),
      ),

    declaration: ($) =>
      seq(
        repeat($.hlsl_attribute),
        $._declaration_specifiers,
        commaSep1(
          field(
            "declarator",
            choice(
              // type hint has ambiguity with semantics in struct declarations
              seq(
                choice($._declarator, $.type_hinted_declarator),
                optional(alias($._declarator_semantics, $.semantics)),
              ),
              $.init_declarator,
            ),
          ),
        ),
        ";",
      ),

    declaration_list: ($) =>
      seq("{", repeat(choice($._block_item, $.type_specifier, seq($.visibility_modifier, $.type_specifier))), "}"),

    _declarator_semantics: ($) => seq(":", $.expression),

    // Module visibility, as in `public struct A` or `internal int x;`
    visibility_modifier: (_) => choice("public", "internal", "private"),

    _declaration_modifiers: ($, original) => choice(original, $.visibility_modifier),

    _empty_declaration: ($) =>
      seq(repeat(choice($.ms_declspec_modifier, $.visibility_modifier, $.hlsl_attribute)), $.type_specifier, ";"),

    // Members take attributes, as in `[mutating] void reset()`
    field_declaration: ($, original) => seq(repeat($.hlsl_attribute), original),
    inline_method_definition: ($, original) => seq(repeat($.hlsl_attribute), original),

    // C++'s, with the `where` clause of a generic type ahead of its body
    _class_declaration_item: ($) =>
      prec.right(
        seq(
          choice(
            field("name", $._class_name),
            seq(
              optional(field("name", $._class_name)),
              optional($.virtual_specifier),
              optional($.base_class_clause),
              optional($.where_clause),
              field("body", $.field_declaration_list),
            ),
          ),
          optional($.attribute_specifier),
        ),
      ),

    type_hinted_declarator: ($) => seq($.identifier, $.type_hint),
    type_hint: ($) => seq(":", $._type_declarator),

    interface_specifier: ($) =>
      seq(choice("interface", "dyn", "some", seq("dyn", "interface"), seq("some", "interface")), $._class_declaration),

    extension_specifier: ($) => seq("extension", $._class_declaration),

    type_specifier: ($, original) =>
      choice(original, $.interface_specifier, $.extension_specifier, $.associatedtype_specifier),

    template_argument_list: ($) =>
      seq(
        "<",
        commaSep(
          choice(
            prec(
              1,
              prec.dynamic(
                4,
                seq("let", $.identifier, optional($.interface_requirements), optional(seq("=", $.expression))),
              ),
            ),
            prec.dynamic(
              3,
              seq($.type_descriptor, optional($.interface_requirements), optional(seq("=", $.type_descriptor))),
            ),
            prec.dynamic(2, alias($.type_parameter_pack_expansion, $.parameter_pack_expansion)),
            prec.dynamic(1, $.expression),
          ),
        ),
        alias(token(prec(1, ">")), ">"),
      ),
    // A value parameter's type, as in `let N : int`, takes the same position
    interface_requirements: ($) =>
      prec.left(seq(":", andSep1(choice($.identifier, alias($.primitive_type, $.identifier))))),

    _function_declarator_seq: ($, original) => seq(original, optional($.where_clause)),
    where_clause: ($, original) =>
      prec.right(
        seq(
          "where",
          commaSep1(seq($.type_descriptor, optional($.interface_requirements), optional(seq("=", $.type_descriptor)))),
        ),
      ),

    binary_expression: ($, original) => {
      const table = [
        ["is", PREC.IS],
        ["as", PREC.AS],
      ];

      return choice(
        ...original.members,
        ...table.map(([operator, precedence]) => {
          return prec.left(
            precedence,
            seq(
              field("left", $.expression),
              // @ts-ignore
              field("operator", operator),
              field("right", $.expression),
            ),
          );
        }),
      );
    },

    import_statement: ($) =>
      prec(2, seq(optional(choice("__exported", $.visibility_modifier)), "import", dotSep1($.identifier), ";")),

    _field_declaration_list_item: ($, original) =>
      choice(
        original,
        $.property_declaration,
        $.subscript_declaration,
        $.init_declaration,
        $.associatedtype_declaration,
      ),
    init_declaration: ($) => seq("__init", $.parameter_list, choice($.compound_statement, ";")),
    subscript_declaration: ($) =>
      seq(
        "__subscript",
        $.parameter_list,
        optional($.trailing_return_type),
        alias($._accessor_block, $.compound_statement),
      ),
    property_declaration: ($) =>
      seq(
        "property",
        choice(
          seq($.identifier, ":", $.type_descriptor),
          seq(alias($._property_type, $.type_descriptor), $.identifier),
        ),
        alias($._accessor_block, $.compound_statement),
      ),
    // A type without the trailing macro annotations of the C grammar, which would take the property name
    _property_type: ($) => seq(repeat($.type_qualifier), field("type", $.type_specifier), repeat("*")),
    _accessor_block: ($) => seq("{", repeat(choice($.property_get, $.property_set)), "}"),
    property_get: ($) => seq("get", choice($.compound_statement, ";")),
    property_set: ($) => seq("set", choice($.compound_statement, ";")),
    associatedtype_declaration: ($) => seq("associatedtype", $._type_identifier, optional($.base_class_clause), ";"),
    associatedtype_specifier: ($) => prec.right(seq($.type_specifier, ".", $.type_specifier)),
  },
});

function commaSep(rule) {
  return optional(commaSep1(rule));
}

function commaSep1(rule) {
  return seq(rule, repeat(seq(",", rule)));
}

function dotSep1(rule) {
  return seq(rule, repeat(seq(".", rule)));
}

function andSep1(rule) {
  return seq(rule, repeat(seq("&", rule)));
}
