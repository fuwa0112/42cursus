#include "ft_ping.h"
#include <arpa/inet.h>
#include <linux/icmp.h>
#include <netdb.h>
#include <stdio.h>
#include <unistd.h>

static int resolve(struct session *s)
{
    struct addrinfo hints = {.ai_family = AF_INET, .ai_socktype = SOCK_RAW,
                             .ai_protocol = IPPROTO_ICMP};
    struct addrinfo *result;
    int error = getaddrinfo(s->opt.host, NULL, &hints, &result);

    if (error) {
        fprintf(stderr, "ft_ping: unknown host %s (%s)\n", s->opt.host,
                gai_strerror(error));
        return -1;
    }
    s->dst = *(struct sockaddr_in *)result->ai_addr;
    freeaddrinfo(result);
    if (!inet_ntop(AF_INET, &s->dst.sin_addr, s->address, sizeof(s->address))) {
        perror("ft_ping: inet_ntop");
        return -1;
    }
    return 0;
}

int main(int argc, char **argv)
{
    static struct session s;
    int status;

    parse_options(argc, argv, &s.opt);
    if (resolve(&s) < 0)
        return 1;
    s.fd = socket(AF_INET, SOCK_RAW, IPPROTO_ICMP);
    if (s.fd < 0) {
        perror("ft_ping: ICMP raw socket");
        return 1;
    }
    /* A loopback raw socket also sees our outgoing echo requests. */
    struct icmp_filter filter = {.data = 1u << ICMP_ECHO};
    if (setsockopt(s.fd, SOL_RAW, ICMP_FILTER, &filter, sizeof(filter)) < 0) {
        perror("ft_ping: ICMP_FILTER");
        close(s.fd);
        return 1;
    }
    s.id = (uint16_t)getpid();
    if (s.opt.ttl && setsockopt(s.fd, IPPROTO_IP, IP_TTL, &s.opt.ttl,
                                sizeof(s.opt.ttl)) < 0) {
        perror("ft_ping: IP_TTL");
        close(s.fd);
        return 1;
    }
    setvbuf(stdout, NULL, _IOLBF, 0);
    status = run_ping(&s);
    close(s.fd);
    return status;
}
