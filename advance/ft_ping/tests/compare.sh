#!/bin/sh
# The reference program is run independently by this optional defense test.
set -eu
export LC_ALL=C
ref=${1:-ping}
version=$("$ref" -V 2>&1) || { echo 'GNU inetutils 2.0 reference required' >&2; exit 1; }
if ! printf '%s\n' "$version" | grep -Eq '\(GNU inetutils\) 2\.0([[:space:]]|$)'; then
    printf 'Expected GNU inetutils 2.0, got:\n%s\n' "$version" >&2
    exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

normalize() {
    # Ignore only process-specific values and RTT measurements. Preserve layout.
    sed -E -e 's/id 0x[[:xdigit:]]+ = [0-9]+/id ID = PID/g' \
        -e 's/time=[0-9]+([.][0-9]+)? ms/time=RTT ms/g' \
        -e '/^round-trip /d' "$1"
}
for target in 127.0.0.1 localhost; do
    for mode in plain verbose; do
        set -- -c 2
        if [ "$mode" = verbose ]; then set -- "$@" -v; fi
        timeout 8 "$ref" "$@" "$target" > "$tmp/ref"
        timeout 8 ./ft_ping "$@" "$target" > "$tmp/ft"
        normalize "$tmp/ref" > "$tmp/ref.txt"
        normalize "$tmp/ft" > "$tmp/ft.txt"
        diff -u "$tmp/ref.txt" "$tmp/ft.txt"
        printf 'PASS: %s %s\n' "$target" "$mode"
    done
done
