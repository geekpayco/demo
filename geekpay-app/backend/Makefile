dev:
	docker-compose up -d

dev-down:
	docker-compose down

dev-down-volume:
	docker-compose down

typeorm:migration:generate:
	rm -rf build && pnpm build && pnpm typeorm migration:generate ./src/migrations/added-active -d ./src/utils/data-source.ts
	

db-push:
	pnpm build && pnpm typeorm typeorm:migration:generate:run