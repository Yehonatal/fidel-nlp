.PHONY: test-all conformance

PYTHON ?= $(shell if [ -x packages/py-fidel-tools/.venv/bin/python ]; then echo packages/py-fidel-tools/.venv/bin/python; else echo python3; fi)
PYTEST ?= $(shell if [ -x packages/py-fidel-tools/.venv/bin/pytest ]; then echo packages/py-fidel-tools/.venv/bin/pytest; else echo pytest; fi)

test-all:
	diff -q packages/lang-am/am.json packages/py-fidel-tools/fidel_tools/lang_am/am.json
	pnpm --filter ./packages/core build
	pnpm --filter ./packages/lang-am build
	pnpm --filter ./packages/validate-pack build
	node packages/validate-pack/dist/bin.js --strict packages/lang-am/am.json
	cargo test --manifest-path packages/core-native/Cargo.toml
	pnpm --filter "@fidel-tools/*" test
	PYTHONPATH=packages/py-fidel-tools $(PYTEST) packages/py-fidel-tools/tests
	$(MAKE) conformance

conformance:
	node conformance/run_ts.mjs
	node conformance/run_wasm.mjs
	$(PYTHON) conformance/run_py.py
