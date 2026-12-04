.DEFAULT_GOAL := up
.PHONY: up down logs ps test
.env:
	cp .env.example .env
up: .env
	docker compose up --build -d --wait
down:
	docker compose down
logs:
	docker compose logs --tail 80 -f
ps:
	docker compose ps
test:
	docker compose run --rm --no-deps -v "$(CURDIR)/tests:/srv/tests:ro" game python -m unittest discover -s tests -p 'test_*.py' -v

