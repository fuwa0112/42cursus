#include "ft_ping.h"
#include <arpa/inet.h>
#include <netinet/ip_icmp.h>
#include <stdio.h>
#include <string.h>
#include <sys/time.h>

uint16_t read16(const uint8_t *p)
{
    return (uint16_t)((p[0] << 8) | p[1]);
}

void write16(uint8_t *p, uint16_t value)
{
    p[0] = (uint8_t)(value >> 8);
    p[1] = (uint8_t)value;
}

uint16_t checksum(const uint8_t *data, size_t length)
{
    uint32_t sum = 0;

    while (length >= 2) {
        sum += read16(data);
        data += 2;
        length -= 2;
    }
    if (length)
        sum += (uint32_t)*data << 8;
    while (sum >> 16)
        sum = (sum & 0xffffu) + (sum >> 16);
    return (uint16_t)~sum;
}

void make_request(const struct session *s, uint8_t *message, uint16_t seq,
                  int64_t now)
{
    memset(message, 0, ICMP_HEADER);
    message[0] = ICMP_ECHO;
    write16(message + 4, s->id);
    write16(message + 6, seq);
    for (size_t i = 0; i < s->opt.size; ++i)
        message[ICMP_HEADER + i] = (uint8_t)i;
    if (s->opt.size >= sizeof(now))
        memcpy(message + ICMP_HEADER, &now, sizeof(now));
    write16(message + 2, checksum(message, ICMP_HEADER + s->opt.size));
}

/* ICMP errors may quote only the IP header and 8 bytes of the request. */
static size_t ip_header(const uint8_t *ip, size_t captured)
{
    if (captured < 20 || ip[0] >> 4 != 4 || ip[9] != IPPROTO_ICMP)
        return 0;
    size_t n = (ip[0] & 0x0fu) * 4u;
    if (n < 20 || captured < n + ICMP_HEADER || read16(ip + 2) < n + ICMP_HEADER)
        return 0;
    if (read16(ip + 6) & 0x1fffu)
        return 0;
    return n;
}

static void reply(struct session *s, const uint8_t *icmp, size_t n,
                  const char *source, unsigned ttl, int64_t now)
{
    uint16_t seq = read16(icmp + 6);
    struct probe *probe = &s->probes[seq];

    if (icmp[1] || n != s->opt.size + ICMP_HEADER ||
        read16(icmp + 4) != s->id || !probe->sent)
        return;
    if (s->opt.size >= sizeof(probe->sent_at) &&
        memcmp(icmp + ICMP_HEADER, &probe->sent_at, sizeof(probe->sent_at)))
        return;
    double ms = (double)(now - probe->sent_at) / 1000000.0;
    if (!s->opt.quiet) {
        printf("%zu bytes from %s: icmp_seq=%u ttl=%u", n, source, seq, ttl);
        if (s->opt.size >= sizeof(struct timeval))
            printf(" time=%.3f ms", ms);
        if (probe->replied)
            printf(" (DUP!)");
        putchar('\n');
    }
    record_reply(s, probe, ms);
}

void handle_packet(struct session *s, const uint8_t *ip, size_t size,
                   int64_t now)
{
    size_t header = ip_header(ip, size);
    if (!header || read16(ip + 2) > size)
        return;
    const uint8_t *icmp = ip + header;
    size_t n = read16(ip + 2) - header;
    char source[INET_ADDRSTRLEN];

    if (checksum(icmp, n) || !inet_ntop(AF_INET, ip + 12, source, sizeof(source)))
        return;
    if (icmp[0] == ICMP_ECHOREPLY) {
        if (!memcmp(ip + 12, &s->dst.sin_addr, 4))
            reply(s, icmp, n, source, ip[8], now);
        return;
    }
    if (s->opt.quiet || (icmp[0] != ICMP_TIME_EXCEEDED &&
        icmp[0] != ICMP_DEST_UNREACH && icmp[0] != ICMP_PARAMETERPROB &&
        icmp[0] != ICMP_REDIRECT && icmp[0] != ICMP_SOURCE_QUENCH))
        return;
    const uint8_t *inner = icmp + ICMP_HEADER;
    size_t ihl = ip_header(inner, n - ICMP_HEADER);
    if (!ihl || memcmp(inner + 16, &s->dst.sin_addr, 4))
        return;
    const uint8_t *request = inner + ihl;
    if (request[0] != ICMP_ECHO || request[1] || read16(request + 4) != s->id ||
        !s->probes[read16(request + 6)].sent)
        return;
    print_error_packet(inner, ihl, icmp[0], icmp[1], source, n, s->opt.verbose);
}
