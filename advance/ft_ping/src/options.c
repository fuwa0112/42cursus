#include "ft_ping.h"
#include <argp.h>
#include <errno.h>
#include <limits.h>
#include <stdlib.h>

enum { OPT_TTL = 256 };

static const struct argp_option flags[] = {
    {"count", 'c', "NUMBER", 0, "Send NUMBER echo requests", 0},
    {"verbose", 'v', NULL, 0, "Print the identifier and decode ICMP errors", 0},
    {"ttl", OPT_TTL, "N", 0, "Set the outgoing IPv4 TTL (1..255)", 0},
    {"timeout", 'w', "N", 0, "Stop after N seconds", 0},
    {"linger", 'W', "N", 0, "Wait at most N seconds after the final request", 0},
    {"quiet", 'q', NULL, 0, "Only print the heading and summary", 0},
    {"size", 's', "NUMBER", 0, "Set echo payload size in bytes (default 56)", 0},
    {0}
};

static unsigned number(struct argp_state *state, const char *arg,
                       unsigned min, unsigned max)
{
    char *end;
    unsigned long n;

    errno = 0;
    n = strtoul(arg, &end, 10);
    if (*arg < '0' || *arg > '9' || *end || errno || n < min || n > max)
        argp_error(state, "expected an integer from %u to %u, got '%s'",
                   min, max, arg);
    return (unsigned)n;
}

static error_t parse(int key, char *arg, struct argp_state *state)
{
    struct options *opt = state->input;

    switch (key) {
    case 'c': opt->count = number(state, arg, 1, UINT_MAX); break;
    case 'w': opt->timeout = number(state, arg, 1, INT_MAX); break;
    case 'W': opt->linger = number(state, arg, 0, INT_MAX); break;
    case 's': opt->size = number(state, arg, 0, MAX_DATA); break;
    case OPT_TTL: opt->ttl = (int)number(state, arg, 1, 255); break;
    case 'v': opt->verbose = true; break;
    case 'q': opt->quiet = true; break;
    case ARGP_KEY_ARG:
        if (opt->host)
            argp_error(state, "expected one IPv4 destination");
        opt->host = arg;
        break;
    case ARGP_KEY_END:
        if (!opt->host)
            argp_error(state, "missing host operand");
        break;
    default: return ARGP_ERR_UNKNOWN;
    }
    return 0;
}

void parse_options(int argc, char **argv, struct options *opt)
{
    static const struct argp parser = {
        .options = flags, .parser = parse, .args_doc = "HOST",
        .doc = "Send ICMP ECHO_REQUEST packets to an IPv4 host."
    };

    opt->size = 56;
    opt->linger = 10;
    argp_parse(&parser, argc, argv, 0, NULL, opt);
}
