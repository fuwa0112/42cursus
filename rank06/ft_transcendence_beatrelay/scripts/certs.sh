#!/bin/sh
set -eu
umask 077
directory="${DATA_DIR:-data}/tls"
host="${SITE_HOST:-localhost}"
case "$host" in ''|*[!a-zA-Z0-9.-]*) echo 'SITE_HOST must be a hostname or IPv4 address.' >&2; exit 1;; esac
mkdir -p "$directory"
cd "$directory"
if [ ! -s ca.key ] || ! openssl x509 -in ca.crt -noout -checkend 86400 >/dev/null 2>&1; then
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1825 \
    -subj '/CN=Beat Relay local CA' -addext 'basicConstraints=critical,CA:TRUE' \
    -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout ca.key -out ca.crt
  rm -f server.crt
fi
if [ -s server.key ] && [ "$(cat hostname 2>/dev/null || true)" = "$host" ] && \
   openssl x509 -in server.crt -noout -checkend 86400 >/dev/null 2>&1; then exit 0; fi
san='DNS:localhost,IP:127.0.0.1,IP:::1'
case "$host" in
  localhost) ;;
  *[!0-9.]*) san="$san,DNS:$host";;
  *) san="$san,IP:$host";;
esac
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj '/CN=Beat Relay' \
  -keyout server.key -out server.csr
printf 'subjectAltName=%s\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\nkeyUsage=digitalSignature\n' "$san" > extensions
openssl x509 -req -days 365 -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
  -extfile extensions -out server.crt
printf '%s' "$host" > hostname
