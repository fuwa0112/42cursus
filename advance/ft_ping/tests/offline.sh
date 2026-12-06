#!/bin/sh
set -eu
export LC_ALL=C
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
./ft_ping '-?' > "$tmp/help"
grep -q -- '--verbose' "$tmp/help"
grep -q -- '--ttl' "$tmp/help"

reject() {
    if ./ft_ping "$@" > "$tmp/out" 2>&1; then
        echo "unexpected success: $*" >&2
        exit 1
    fi
    if grep -q 'raw socket' "$tmp/out"; then
        echo "invalid input reached socket creation: $*" >&2
        exit 1
    fi
}
reject
reject --bad-flag 127.0.0.1
reject -c
reject -c 0 127.0.0.1
reject -s 65508 127.0.0.1
reject --ttl=256 127.0.0.1
reject --ttl=-1 127.0.0.1
reject -W nope 127.0.0.1
reject 127.0.0.1 localhost
reject 'invalid host!'
grep -q 'unknown host' "$tmp/out"

./build/packet_test > "$tmp/decoded"
test "$(grep -c 'Time to live exceeded' "$tmp/decoded")" -eq 1
test "$(grep -c 'Destination Port Unreachable' "$tmp/decoded")" -eq 1
test "$(grep -c '^IP Hdr Dump:' "$tmp/decoded")" -eq 2
test "$(grep -c '^ICMP: type 8, code 0, size 25, id 0x1234, seq 0x0007$' "$tmp/decoded")" -eq 2
test "$(grep -c 'bytes from 192.0.2.2: icmp_seq=7' "$tmp/decoded")" -eq 2
grep -q 'time=3.000 ms (DUP!)' "$tmp/decoded"
echo 'PASS: CLI, checksums, IPv4 options, truncated packets, quoted errors, duplicate replies and RTT'

timeout 6 ./build/loop_test > "$tmp/loop"
grep -q '^36 bytes from 192.0.2.254: Time to live exceeded$' "$tmp/loop"
grep -q '^64 bytes from 192.0.2.2: icmp_seq=1 ' "$tmp/loop"
grep -qx '2 packets transmitted, 1 packets received, 50% packet loss' "$tmp/loop"
echo 'PASS: TTL exceeded on sequence 0, next request succeeds, both appear in the summary'
