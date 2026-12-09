# Linguistic Decisions Requiring Native-Speaker Review

Each item records the default chosen during the NLP correctness pass, the alternative, and the rationale.

---

## Phase 1: Transliterator (`felig` & `sera` maps)

1. **`ሃ`, `ሓ`, `ኃ`, `ኻ` mapping in `felig`**:
   - **Default chosen**: `ሃ → ha`, `ሓ → ha`, `ኃ → ha`, `ኻ → Ka` (consistent 4th-order `-a` vowel).
   - **Alternative**: Keep legacy `ሃ/ሓ/ኃ/ኻ → he` (4th order indistinguishable from 1st order `ሀ/ሐ/ኀ`).
   - **Rationale**: In Ethiopic phonology and SERA, 4th-order `ሃ` is `-a` (`ha`), distinct from 1st-order `ሀ` (`he`). Mapping `ሃ → he` caused `ሃኪም → hekim` instead of `hakim`.

2. **`ዐ` family mapping in `felig` and `sera`**:
   - **Default chosen**: `ዐ→a, ዑ→u, ዒ→i, ዓ→a, ዔ→E, ዕ→I, ዖ→o` (matching `አ` family, no collision with `ኧ→e`).
   - **Alternative**: Distinguish `ዐ` with a leading apostrophe/backtick (e.g. `'a`, `'u`) in `sera`.
   - **Rationale**: In `felig` (used internally by the stemmer and search transliterator), `ዐ` and `አ` are homophonous in modern Amharic; previous mapping of `ዐ/ዓ/ዕ → e` collided with `ኧ` and corrupted `ዓለም → elem → ኧለም`.

3. **`ኸ` family mapping in `felig` and `sera`**:
   - **Default chosen**: `ኸ→Ke, ኹ→Ku, ኺ→Ki, ኻ→Ka, ኼ→KE, ኽ→K, ኾ→Ko`.
   - **Alternative**: Collapse `ኸ` to `h` (`he..ho`).
   - **Rationale**: `ኸ` is a velar/uvular fricative distinct from `ሀ` in Amharic (e.g. `ኸረ`), and `K` is the standard SERA representation.

4. **Unmapped character behavior**:
   - **Default chosen**: `onUnmapped: "passthrough"` (preserves Latin, quotes, hyphens, Ethiopic numerals `፩-፼`, punctuation).
   - **Alternative**: `"strip"` (legacy behavior, which silently deleted Latin words, hyphens, and Ethiopic numerals).
   - **Rationale**: Silently dropping characters loses data in mixed-script text; `"strip"` and `"error"` remain available as explicit options.
