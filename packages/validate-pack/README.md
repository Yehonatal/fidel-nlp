# @fidel-tools/validate-pack

<p align="center">
  The automated CLI validation and linting tool for verifying schema correctness, duplicate rules, and cyclic maps in <strong>Fidel NLP</strong> (by Fidel Tools) language packs.
</p>

<p align="center">
  <a href="https://fidel-nlp.vercel.app/"><img src="https://img.shields.io/badge/docs-fidel--nlp-black.svg" alt="Docs" /></a>
  <a href="https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://www.npmjs.com/package/@fidel-tools/validate-pack"><img src="https://img.shields.io/npm/v/@fidel-tools/validate-pack.svg" alt="NPM Version" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/maintained%20with-pnpm-ff69b4.svg" alt="pnpm" /></a>
</p>

---

## Overview

`@fidel-tools/validate-pack` is a validation utility and CLI tool for Fidel NLP (by Fidel Tools) language packs. It performs static schema and semantic checks to catch missing required blocks, empty strings/keys, circular references, self-mappings, multi-hop normalization chains, overlaps, and duplicate definitions.

---

## Features

- **Full Schema Validation**: Enforces required `LanguagePack` blocks (`meta`, `stopwords`, `stemmer`, `transliteration`) and validates `numbers`, `sentiment`, `ner`, and `stopword_affixes`.
- **Cycle, Self-Map & Chain Detection**: Flags cyclic loops, self-mappings (`a -> a`), and multi-hop chains (`a -> b -> c`) in `char_map`.
- **Linguistic Lints (`--pedantic`)**: Reports transliteration collisions and un-normalized homophones in word lists as informational diagnostics (promoted to warnings under `--pedantic`).
- **Immutable Auto-Fix (`--fix`)**: Non-mutating `fixPack()` removes empty strings, self-mappings, 2-hop chains, array duplicates, and `stopwords`/`protected_words` overlaps.
- **CI-Friendly CLI**: Supports `--strict`, `--pedantic`, `--json`, `--fix`, `--help`, and multiple file paths.

---

## Installation

Install globally for CLI usage or locally for programmatic access:

```bash
# Global CLI installation
pnpm add -g @fidel-tools/validate-pack

# Local project dependency
pnpm add @fidel-tools/validate-pack
```

---

## CLI Usage

```bash
# Validate one or more language packs
validate-pack ./path/to/am.json

# Fail on any warnings (CI mode)
validate-pack --strict ./path/to/am.json

# Include pedantic linguistic diagnostics and output JSON
validate-pack --pedantic --json ./path/to/am.json

# Auto-fix duplicates, self-mappings, chains, and overlaps
validate-pack --fix ./path/to/am.json
```

---

## Programmatic API

```typescript
import { validatePack, fixPack } from '@fidel-tools/validate-pack';
import amPack from '@fidel-tools/lang-am';

// Validate pack schema and logic
const report = validatePack(amPack, { pedantic: false });
console.log(report.isValid);  // true
console.log(report.errors);   // Fatal schema/cycle errors
console.log(report.warnings); // Actionable warnings
console.log(report.info);     // Informational linguistic notes

// Fix pack programmatically (returns a deep clone without mutating input)
const { fixedPack, fixedCount } = fixPack(amPack);
```

---

## API Reference

### `validatePack(pack: any, options?: { pedantic?: boolean }): ValidationResult`
Returns `{ isValid, errors, warnings, info }`.

### `fixPack(pack: any): { fixedPack: any, fixedCount: number }`
Clones `pack` via `structuredClone`, applies safe automatic fixes, and returns `{ fixedPack, fixedCount }`.

---

## License

Part of [Fidel NLP](https://fidel-nlp.vercel.app/) by Fidel Tools ([GitHub](https://github.com/Yehonatal/fidel-nlp)). Licensed under the [MIT License](https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE).
