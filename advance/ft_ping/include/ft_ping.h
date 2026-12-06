#ifndef FT_PING_H
#define FT_PING_H

#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
#include <netinet/in.h>

#define SECOND_NS INT64_C(1000000000)
#define ICMP_HEADER 8
#define MAX_DATA 65507

struct options {
    const char *host;
    unsigned count;
    unsigned timeout;
    unsigned linger;
    unsigned size;
    int ttl;
    bool verbose;
    bool quiet;
};

struct probe {
    int64_t sent_at;
    bool sent;
    bool replied;
};

struct session {
    struct options opt;
    struct sockaddr_in dst;
    char address[INET_ADDRSTRLEN];
    int fd;
    uint16_t id;
    uint64_t transmitted;
    uint64_t received;
    uint64_t duplicates;
    double minimum;
    double maximum;
    double mean;
    double m2;
    struct probe probes[UINT16_MAX + 1u];
};

void parse_options(int argc, char **argv, struct options *opt);
int run_ping(struct session *s);
void print_summary(const struct session *s);
void record_reply(struct session *s, struct probe *probe, double ms);
uint16_t read16(const uint8_t *p);
void write16(uint8_t *p, uint16_t value);
uint16_t checksum(const uint8_t *data, size_t length);
void make_request(const struct session *s, uint8_t *message, uint16_t seq,
                  int64_t now);
void handle_packet(struct session *s, const uint8_t *ip, size_t size,
                   int64_t now);
void print_error_packet(const uint8_t *inner, size_t header, uint8_t type,
                        uint8_t code, const char *source, size_t length,
                        bool verbose);

#endif
