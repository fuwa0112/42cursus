#include "ft_ping.h"
#include <arpa/inet.h>
#include <assert.h>
#include <netinet/ip_icmp.h>
#include <string.h>

enum { SEQ = 7, IHL = 24, DATA = 17, FRAME = IHL + ICMP_HEADER + DATA };
static const int64_t sent_at = 123000000;

static void fix_checksum(uint8_t *icmp, size_t length)
{
    write16(icmp + 2, 0);
    write16(icmp + 2, checksum(icmp, length));
}

static void ip_header(uint8_t *ip, size_t header, size_t total,
                      const char *src, const char *dst)
{
    ip[0] = (uint8_t)(0x40 + header / 4);
    write16(ip + 2, (uint16_t)total);
    ip[8] = 64;
    ip[9] = IPPROTO_ICMP;
    assert(inet_pton(AF_INET, src, ip + 12) == 1);
    assert(inet_pton(AF_INET, dst, ip + 16) == 1);
}

static void test_echo(struct session *s, uint8_t *frame)
{
    uint8_t *icmp = frame + IHL;
    const size_t n = FRAME - IHL;

    ip_header(frame, IHL, FRAME, "192.0.2.2", "192.0.2.1");
    make_request(s, icmp, SEQ, sent_at);
    assert(icmp[0] == ICMP_ECHO && read16(icmp + 4) == s->id);
    assert(checksum(icmp, n) == 0);
    icmp[0] = ICMP_ECHOREPLY;
    fix_checksum(icmp, n);
    for (size_t i = 0; i < FRAME; ++i)
        handle_packet(s, frame, i, sent_at);
    frame[12] ^= 1;
    handle_packet(s, frame, FRAME, sent_at);
    frame[12] ^= 1;
    icmp[4] ^= 1;
    fix_checksum(icmp, n);
    handle_packet(s, frame, FRAME, sent_at);
    icmp[4] ^= 1;
    fix_checksum(icmp, n);
    icmp[n - 1] ^= 1;
    handle_packet(s, frame, FRAME, sent_at);
    icmp[n - 1] ^= 1;
    icmp[8] ^= 1;
    fix_checksum(icmp, n);
    handle_packet(s, frame, FRAME, sent_at);
    assert(s->received == 0);
    icmp[8] ^= 1;
    fix_checksum(icmp, n);
    handle_packet(s, frame, FRAME, sent_at + 1000000);
    handle_packet(s, frame, FRAME, sent_at + 3000000);
    assert(s->received == 1 && s->duplicates == 1);
    assert(s->minimum == 1 && s->mean == 2 && s->maximum == 3 && s->m2 == 2);
}

static void test_error(struct session *s)
{
    /* Minimal RFC 792 quotation. The quoted IP packet was originally longer. */
    uint8_t frame[20 + ICMP_HEADER + IHL + ICMP_HEADER] = {0};
    uint8_t *icmp = frame + 20;
    uint8_t *inner = icmp + ICMP_HEADER;
    uint8_t *quoted = inner + IHL;
    const size_t n = sizeof(frame) - 20;

    ip_header(frame, 20, sizeof(frame), "192.0.2.254", "192.0.2.1");
    ip_header(inner, IHL, FRAME, "192.0.2.1", "192.0.2.2");
    icmp[0] = ICMP_TIME_EXCEEDED;
    quoted[0] = ICMP_ECHO;
    write16(quoted + 4, s->id);
    write16(quoted + 6, SEQ);
    fix_checksum(icmp, n);
    for (size_t i = 0; i < sizeof(frame); ++i) {
        write16(frame + 2, (uint16_t)i);
        handle_packet(s, frame, i, sent_at);
    }
    write16(frame + 2, sizeof(frame));
    quoted[4] ^= 1;
    fix_checksum(icmp, n);
    handle_packet(s, frame, sizeof(frame), sent_at);
    quoted[4] ^= 1;
    fix_checksum(icmp, n);
    handle_packet(s, frame, sizeof(frame), sent_at);
    icmp[0] = ICMP_DEST_UNREACH;
    icmp[1] = ICMP_PORT_UNREACH;
    fix_checksum(icmp, n);
    handle_packet(s, frame, sizeof(frame), sent_at);
    assert(s->received == 0 && s->duplicates == 0);
}

int main(void)
{
    static struct session s;
    uint8_t frame[FRAME] = {0};
    const uint8_t known[] = {0, 1, 0xf2, 3, 0xf4, 0xf5, 0xf6, 0xf7};

    assert(checksum(known, sizeof(known)) == 0x220d);
    assert(checksum(known, 3) == 0x0dfe);
    s.id = 0x1234;
    s.opt.size = DATA;
    s.opt.verbose = true;
    s.probes[SEQ] = (struct probe){.sent_at = sent_at, .sent = true};
    assert(inet_pton(AF_INET, "192.0.2.2", &s.dst.sin_addr) == 1);
    test_error(&s);
    test_echo(&s, frame);
    return 0;
}
