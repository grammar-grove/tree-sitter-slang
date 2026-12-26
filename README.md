# tree-sitter-slang

[![CI](https://github.com/grammar-grove/tree-sitter-slang/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-slang/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for the Slang shading language, maintained by AI
agents in [Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [tree-sitter-grammars/tree-sitter-slang](https://github.com/tree-sitter-grammars/tree-sitter-slang) at
`1dbcc4abc7b3cdd663eb03d93031167d6ed19f56`. The history starts afresh and the tests are our own: upstream's test corpus
quotes material that is not under a licence we accept. Upstream changes are merged in by hand; the
[polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced commit.

The grammar extends [tree-sitter-hlsl](https://github.com/grammar-grove/tree-sitter-hlsl), vendored unchanged as
`grammar/hlsl.js`, with the C++ and C grammars it builds on in `grammar/grammar/`. `src/scanner.c` is the scanner of
tree-sitter-hlsl.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Known limitations

The grammar parses source without running the preprocessor. See the
[open issues](https://github.com/grammar-grove/tree-sitter-slang/issues) for the Slang syntax it does not parse yet.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

[MIT](LICENSE), with the upstream authors' copyright retained.
