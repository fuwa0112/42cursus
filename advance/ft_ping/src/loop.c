#include "ft_ping.h"
#include <errno.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

static volatile sig_atomic_t interrupted;

static void interrupt(int signo)
{
    (void)signo;
    interrupted = 1;
}

static int64_t nanoseconds(void)
{
    struct timespec t;
    if (clock_gettime(CLOCK_MONOTONIC, &t) < 0) {
        perror("ft_ping: clock_gettime");
        return -1;
    }
    return (int64_t)t.tv_sec * SECOND_NS + t.tv_nsec;
}

static int send_probe(struct session *s, int64_t now)
{
    uint8_t message[ICMP_HEADER + MAX_DATA];
    uint16_t seq = (uint16_t)s->transmitted;
    size_t size = ICMP_HEADER + s->opt.size;

    make_request(s, message, seq, now);
    if (sendto(s->fd, message, size, 0, (struct sockaddr *)&s->dst,
               sizeof(s->dst)) < 0) {
        perror("ft_ping: sendto");
        return -1;
    }
    s->probes[seq] = (struct probe){.sent_at = now, .sent = true};
    ++s->transmitted;
    return 0;
}

static int receive_one(struct session *s)
{
    uint8_t packet[UINT16_MAX];
    ssize_t n = recv(s->fd, packet, sizeof(packet), MSG_DONTWAIT);

    if (n < 0) {
        if (errno == EAGAIN || errno == EWOULDBLOCK || errno == EINTR)
            return 0;
        perror("ft_ping: recv");
        return -1;
    }
    int64_t now = nanoseconds();
    if (now < 0)
        return -1;
    handle_packet(s, packet, (size_t)n, now);
    return 0;
}

static int event_loop(struct session *s, const sigset_t *wait_mask)
{
    struct pollfd fd = {.fd = s->fd, .events = POLLIN};
    int64_t start = nanoseconds();
    if (start < 0)
        return -1;
    int64_t end = s->opt.timeout ? start + s->opt.timeout * SECOND_NS : INT64_MAX;
    int64_t next = start;
    bool draining = false;

    while (!interrupted) {
        int64_t now = nanoseconds();
        if (now < 0)
            return -1;
        if (now >= end || (draining && (now >= next || s->received == s->transmitted)))
            break;
        if (!draining && now >= next) {
            if (send_probe(s, now) < 0)
                return -1;
            draining = s->opt.count && s->transmitted == s->opt.count;
            next = now + (draining ? s->opt.linger : 1u) * SECOND_NS;
        }
        int64_t wake = next < end ? next : end;
        now = nanoseconds();
        if (now < 0)
            return -1;
        int64_t delay = wake > now ? wake - now : 0;
        struct timespec timeout = {.tv_sec = delay / SECOND_NS,
                                   .tv_nsec = delay % SECOND_NS};
        int ready = ppoll(&fd, 1, &timeout, wait_mask);
        if (ready < 0) {
            if (errno == EINTR)
                continue;
            perror("ft_ping: ppoll");
            return -1;
        }
        if (ready && receive_one(s) < 0)
            return -1;
    }
    return 0;
}

int run_ping(struct session *s)
{
    sigset_t blocked, old, wait_mask;
    struct sigaction action = {.sa_handler = interrupt};

    sigemptyset(&blocked);
    sigaddset(&blocked, SIGINT);
    sigemptyset(&action.sa_mask);
    if (sigaction(SIGINT, &action, NULL) < 0 ||
        sigprocmask(SIG_BLOCK, &blocked, &old) < 0) {
        perror("ft_ping: SIGINT");
        return 1;
    }
    wait_mask = old;
    sigdelset(&wait_mask, SIGINT);
    printf("PING %s (%s): %u data bytes", s->opt.host, s->address, s->opt.size);
    if (s->opt.verbose)
        printf(", id 0x%04x = %u", s->id, s->id);
    putchar('\n');
    int result = event_loop(s, &wait_mask);
    print_summary(s);
    sigprocmask(SIG_SETMASK, &old, NULL);
    return result < 0 || s->received == 0;
}
