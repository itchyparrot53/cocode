# Common tasks for working on CoCode. Run `make help` for a list.

.PHONY: help setup wasm server web fmt lint test build check docker up down video site site-preview

help: ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  %-8s %s\n", $$1, $$2}'

setup: wasm ## Build WebAssembly and install npm dependencies
	npm ci

wasm: ## Build the WebAssembly packages (browser and Node)
	wasm-pack build cocode-wasm
	wasm-pack build cocode-wasm --target nodejs --out-dir pkg-node

server: ## Run the Rust server on port 3030
	cargo run -p cocode-server

web: ## Run the Vite dev server on port 5173
	npm run dev

fmt: ## Format Rust and TypeScript
	cargo fmt --all
	npx prettier --write .

lint: ## Lint Rust and type-check TypeScript
	cargo clippy --workspace --all-targets -- -D warnings
	npm run check

test: ## Run Rust and frontend tests
	cargo test --workspace
	npm test

build: ## Build the production web app
	npm run build

check: ## Run every CI check without changing files
	cargo fmt --all -- --check
	npx prettier --check .
	$(MAKE) lint test build

docker: ## Build the Docker image
	docker build -t cocode:local .

up: ## Start CoCode with Docker Compose
	docker compose up -d --build

down: ## Stop Docker Compose
	docker compose down

video: ## Render the explainer video (needs `npm install` in video/)
	cd video && npm run render

site: ## Rebuild the landing site's bundles (site/assets/coco.js and fx.js)
	npx esbuild site/src/coco.ts --bundle --minify --format=iife --target=es2020 --outfile=site/assets/coco.js
	npx esbuild site/src/fx/index.ts --bundle --minify --format=iife --target=es2020 --outfile=site/assets/fx.js

site-preview: site ## Serve the landing site at http://localhost:4173
	mkdir -p site/assets/video
	cp docs/video/cocode-explainer.mp4 site/assets/video/
	python3 -m http.server 4173 --bind 127.0.0.1 --directory site
