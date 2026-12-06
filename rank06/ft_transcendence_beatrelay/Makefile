.DEFAULT_GOAL := up
COMPOSE ?= docker compose
.PHONY: all up play open url review check health test logs ps stop down restart build cert config help clean fclean re demo game status
all: up
up:
	$(COMPOSE) up -d --build --wait
	@$(MAKE) --no-print-directory url
play: up
	@$(MAKE) --no-print-directory open
open:
	@port=$$($(COMPOSE) port app 8443) && addr="https://localhost:$${port##*:}" && { if command -v open >/dev/null 2>&1; then open "$$addr" || echo "$$addr"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$$addr" || echo "$$addr"; else echo "$$addr"; fi; }
url:
	@port=$$($(COMPOSE) port app 8443) && printf 'https://localhost:%s\n' "$${port##*:}"
review: up
	@$(MAKE) --no-print-directory check
check: health
	$(COMPOSE) exec -T app npm test
health:
	$(COMPOSE) exec -T app node scripts/health.mjs --review
test:
	$(COMPOSE) run --build --rm --no-deps app npm test
logs:
	$(COMPOSE) logs -f --tail=100 app
ps:
	$(COMPOSE) ps
stop:
	$(COMPOSE) stop
down:
	$(COMPOSE) down
restart:
	$(COMPOSE) up -d --build --force-recreate --wait
build:
	$(COMPOSE) build
game: play
status: ps
clean: down
fclean:
	$(COMPOSE) down --rmi local
re: fclean
	@$(MAKE) --no-print-directory up
demo: up
	$(COMPOSE) cp app:/app/dist/beat-relay-v12.html ./beat-relay-v12.html
cert:
	$(COMPOSE) cp app:/app/data/tls/ca.crt ./beat-relay-ca.crt
config:
	$(COMPOSE) config --quiet
help:
	@printf '%s\n' 'make          Build and start the HTTPS game' 'make play     Start and open the game' 'make review   Start, check HTTPS routes and run tests' 'make check    Check the running app and run tests' 'make test     Run the automated tests in the app image' 'make url/open Show URL / open browser' 'make ps/logs  Show status / follow logs (Ctrl-C exits)' 'make build    Build the image' 'make game     Same as play' 'make demo     Export the standalone game HTML' 'make clean / fclean / re   Down / remove app image / rebuild; retain data' 'make config   Validate compose.yaml' 'make cert     Export the public review CA' 'make restart  Restart the service' 'make stop     Stop containers' 'make down     Remove containers, keep saved data'
