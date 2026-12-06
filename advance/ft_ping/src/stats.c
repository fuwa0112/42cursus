#include "ft_ping.h"
#include <inttypes.h>
#include <math.h>
#include <stdio.h>
#include <sys/time.h>

void record_reply(struct session *s, struct probe *probe, double ms)
{
    double delta = ms - s->mean;

    if (!s->received || ms < s->minimum)
        s->minimum = ms;
    if (!s->received || ms > s->maximum)
        s->maximum = ms;
    if (probe->replied)
        ++s->duplicates;
    else
        ++s->received;
    probe->replied = true;
    s->mean += delta / (double)(s->received + s->duplicates);
    s->m2 += delta * (ms - s->mean);
}

void print_summary(const struct session *s)
{
    printf("--- %s ping statistics ---\n", s->opt.host);
    printf("%" PRIu64 " packets transmitted, %" PRIu64 " packets received",
           s->transmitted, s->received);
    if (s->duplicates)
        printf(", +%" PRIu64 " duplicates", s->duplicates);
    if (s->transmitted)
        printf(", %u%% packet loss", (unsigned)(100.0L *
               (s->transmitted - s->received) / s->transmitted));
    putchar('\n');
    if (s->received && s->opt.size >= sizeof(struct timeval)) {
        double deviation = sqrt(s->m2 / (s->received + s->duplicates));
        printf("round-trip min/avg/max/stddev = %.3f/%.3f/%.3f/%.3f ms\n",
               s->minimum, s->mean, s->maximum, deviation);
    }
}
