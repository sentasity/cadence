# Demo GIF pipeline. See demos/README.md.
.PHONY: demos demo-c-brainstorm

demos: demo-c-brainstorm

demo-c-brainstorm:
	bash demos/setup-fixture.sh
	@for i in 1 2 3; do \
		vhs demos/c-brainstorm.tape && exit 0; \
		echo "vhs attempt $$i failed (Wait timeout: session deviated from tape); rebuilding fixture and retrying"; \
		bash demos/setup-fixture.sh; \
	done; echo "all attempts failed"; exit 1

.PHONY: extensions-tools extensions extensions-check extensions-staged extensions-test
extensions-tools:
	node scripts/extensions/tool.mjs

extensions:
	node scripts/extensions/cli.mjs write

extensions-check:
	node scripts/extensions/cli.mjs check $(if $(BASE_SHA),--base "$$BASE_SHA")
	node scripts/extensions/staged.mjs

extensions-staged:
	node scripts/extensions/staged.mjs

extensions-test:
	node --test tests/extensions/*.test.mjs
