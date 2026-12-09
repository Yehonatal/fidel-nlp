.PHONY: test-all conformance

test-all:
	diff -q packages/lang-am/am.json packages/py-fidel-tools/fidel_tools/lang_am/am.json
	pnpm --filter ./packages/core build
	pnpm --filter ./packages/lang-am build
	pnpm --filter ./packages/validate-pack build
	node packages/validate-pack/dist/bin.js --strict packages/lang-am/am.json
	cargo test --manifest-path packages/core-native/Cargo.toml
	pnpm --filter "@fidel-tools/*" test
	packages/py-fidel-tools/.venv/bin/pytest packages/py-fidel-tools/tests
	$(MAKE) conformance

conformance:
	node conformance/run_ts.mjs
	node conformance/run_wasm.mjs
	packages/py-fidel-tools/.venv/bin/python conformance/run_py.py
