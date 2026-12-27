.PHONY: install db schema seed test demo build

install:
	npm install

db:
	docker compose up -d db

schema:
	npx drizzle-kit push --force

seed:
	npm run seed

test:
	npx vitest run

build:
	npm run build

# One command: Postgres, schema, seed schemes + demo account, production build, start on :3000
demo: db install schema seed build
	npm run start
