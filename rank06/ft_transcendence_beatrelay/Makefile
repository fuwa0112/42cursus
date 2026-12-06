.DEFAULT_GOAL := up
COMPOSE ?= docker compose
export LAN_IP
.PHONY: env lan all up play open url review check health test logs ps stop down restart build cert config help clean fclean re demo game status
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
# Configure the host's LAN IPv4 address (override with LAN_IP=...).
env:
	@set -eu; \
	addr="$${LAN_IP:-}"; \
	if [ -z "$$addr" ]; then \
	  case "$$(uname -s)" in \
	    Darwin) \
	      iface=$$(/sbin/route -n get default 2>/dev/null | awk '/interface:/{print $$2; exit}'); \
	      if [ -n "$$iface" ]; then addr=$$(/usr/sbin/ipconfig getifaddr "$$iface" 2>/dev/null || true); fi; \
	      if [ -z "$$addr" ]; then \
	        addr=$$(/sbin/ifconfig | awk '/^[^[:space:]]/{physical=($$1 ~ /^en[0-9]+:/)} physical && $$1=="inet" && $$2 !~ /^(127\.|169\.254\.)/{print $$2}' | sort -u | awk 'NR==1{a=$$0} END{if(NR==1)print a}'); \
	      fi ;; \
	    Linux) \
	      if command -v ip >/dev/null 2>&1; then addr=$$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<NF;i++)if($$i=="src"){print $$(i+1);exit}}'); fi ;; \
	  esac; \
	fi; \
	if ! printf '%s\n' "$$addr" | awk -F. 'NF==4 && $$1!=127 && $$1!=0 && !($$1==169 && $$2==254) {ok=1; for(i=1;i<=4;i++)if($$i !~ /^[0-9]+$$/ || $$i>255)ok=0} END{exit !ok}'; then \
	  printf '%s\n' 'Could not select a LAN IPv4 address. Check ifconfig and run make env LAN_IP=<your-ip>.' >&2; exit 1; \
	fi; \
	src=/dev/null; if [ -f .env ]; then src=.env; elif [ -f .env.example ]; then src=.env.example; fi; \
	umask 077; tmp=$$(mktemp .env.tmp.XXXXXX); trap 'rm -f "$$tmp"' 0 1 2 15; \
	awk -v host="$$addr" '/^[[:space:]]*(export[[:space:]]+)?SITE_HOST[[:space:]]*=/{if(!written++) print "SITE_HOST=" host; next} {print} END{if(!written)print "SITE_HOST=" host}' "$$src" > "$$tmp"; \
	mv "$$tmp" .env; \
	printf 'Configured .env: SITE_HOST=%s\n' "$$addr"; \
	printf '%s\n' 'Run make restart to apply the setting, or make lan to configure and start together.'
lan: env
	@$(MAKE) --no-print-directory restart
	@$(MAKE) --no-print-directory cert
	@addr=$$(awk -F= '/^SITE_HOST=/{print $$2; exit}' .env); port=$$($(COMPOSE) port app 8443); printf 'LAN game: https://%s:%s/online\n' "$$addr" "$${port##*:}"
help:
	@printf '%s\n' 'make          Build and start the HTTPS game' 'make play     Start and open the game' 'make review   Start, check HTTPS routes and run tests' 'make check    Check the running app and run tests' 'make test     Run the automated tests in the app image' 'make url/open Show URL / open browser' 'make ps/logs  Show status / follow logs (Ctrl-C exits)' 'make build    Build the image' 'make game     Same as play' 'make demo     Export the standalone game HTML' 'make clean / fclean / re   Down / remove app image / rebuild; retain data' 'make config   Validate compose.yaml' 'make cert     Export the public review CA' 'make env      Detect LAN IPv4 and configure .env (template optional)' 'make lan      Configure LAN, rebuild/start, export CA and print URL' 'make restart  Rebuild and recreate the service' 'make stop     Stop containers' 'make down     Remove containers, keep saved data'
