/* Feed the real event loop a local datagram stream. No network privileges. */
#include "ft_ping.h"
#include <arpa/inet.h>
#include <assert.h>
#include <netinet/ip_icmp.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>

static int peer;
static unsigned calls;

static void ipv4(uint8_t *ip, uint16_t size, const char *src, const char *dst)
{
    ip[0] = 0x45;
    write16(ip + 2, size);
    ip[8] = 64;
    ip[9] = IPPROTO_ICMP;
    assert(inet_pton(AF_INET, src, ip + 12) == 1);
    assert(inet_pton(AF_INET, dst, ip + 16) == 1);
}

/* Linked only into this test. First request expires, second request succeeds. */
ssize_t __wrap_sendto(int fd, const void *request, size_t length, int flags,
                      const struct sockaddr *dst, socklen_t dstlen)
{
    uint8_t ip[20 + 64] = {0};
    uint8_t *icmp = ip + 20;
    size_t size;

    (void)fd;
    (void)flags;
    (void)dst;
    (void)dstlen;
    assert(length == 64);
    assert(read16((const uint8_t *)request + 6) == calls);
    if (calls++ == 0) {
        size = 20 + ICMP_HEADER + 20 + ICMP_HEADER;
        ipv4(ip, size, "192.0.2.254", "192.0.2.1");
        icmp[0] = ICMP_TIME_EXCEEDED;
        ipv4(icmp + ICMP_HEADER, 84, "192.0.2.1", "192.0.2.2");
        memcpy(icmp + ICMP_HEADER + 20, request, ICMP_HEADER);
    } else {
        size = 20 + length;
        ipv4(ip, size, "192.0.2.2", "192.0.2.1");
        memcpy(icmp, request, length);
        icmp[0] = ICMP_ECHOREPLY;
    }
    write16(icmp + 2, 0);
    write16(icmp + 2, checksum(icmp, size - 20));
    assert(write(peer, ip, size) == (ssize_t)size);
    return (ssize_t)length;
}

int main(void)
{
    static struct session s;
    int sockets[2];

    assert(socketpair(AF_UNIX, SOCK_DGRAM, 0, sockets) == 0);
    s.fd = sockets[0];
    peer = sockets[1];
    s.opt = (struct options){.host = "192.0.2.2", .size = 56, .count = 2,
                             .linger = 1, .verbose = true};
    strcpy(s.address, s.opt.host);
    assert(inet_pton(AF_INET, s.address, &s.dst.sin_addr) == 1);
    s.id = 123;
    assert(run_ping(&s) == 0);
    assert(calls == 2 && s.received == 1);
    close(s.fd);
    close(peer);
}
