#!/bin/sh
set -eu
export LC_ALL=C
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# A watchdog makes a lost reply or a broken count implementation fail the test.
timeout 8 ./ft_ping -v -c 3 -W 2 localhost > "$tmp/named"
grep -Eq '^PING localhost \([0-9.]+\): 56 data bytes, id 0x[[:xdigit:]]+ = [0-9]+$' "$tmp/named"
for seq in 0 1 2; do
    grep -Eq "^64 bytes from [0-9.]+: icmp_seq=$seq ttl=[0-9]+ time=" "$tmp/named"
done
grep -qx '3 packets transmitted, 3 packets received, 0% packet loss' "$tmp/named"
grep -q '^round-trip min/avg/max/stddev = ' "$tmp/named"

for size in 0 17 120 65507; do
    timeout 5 ./ft_ping -c 1 -W 1 -s "$size" 127.0.0.1 > "$tmp/size"
    grep -q "^$((size + 8)) bytes from 127.0.0.1: icmp_seq=0 " "$tmp/size"
done
timeout 6 ./ft_ping --ttl=1 -w 2 -q 127.0.0.1 > "$tmp/deadline"
grep -Eq '^[12] packets transmitted, [12] packets received, 0% packet loss$' "$tmp/deadline"
if grep -q 'icmp_seq=' "$tmp/deadline"; then exit 1; fi

# Deliver SIGINT to the actual process after its first flushed reply.
python3 - <<'PY'
import os, selectors, signal, subprocess, time
p = subprocess.Popen(["./ft_ping", "127.0.0.1"], stdout=subprocess.PIPE)
try:
    with selectors.DefaultSelector() as selector:
        selector.register(p.stdout, selectors.EVENT_READ)
        output = b""
        end = time.monotonic() + 5
        while b"icmp_seq=0 " not in output:
            if not selector.select(max(0, end - time.monotonic())):
                raise SystemExit("timed out waiting for the first reply")
            chunk = os.read(p.stdout.fileno(), 4096)
            if not chunk:
                raise SystemExit("ft_ping stopped before its first reply")
            output += chunk
    p.send_signal(signal.SIGINT)
    output += p.communicate(timeout=3)[0]
    if p.returncode or b"0% packet loss" not in output or b"ping statistics" not in output:
        raise SystemExit("missing SIGINT summary")
finally:
    if p.poll() is None:
        p.kill()
        p.wait()
PY
echo 'PASS: real IPv4 ICMP, localhost, numeric output, payload limits, deadline, quiet mode and Ctrl+C'
