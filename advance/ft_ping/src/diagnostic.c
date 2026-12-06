#include "ft_ping.h"
#include <arpa/inet.h>
#include <netinet/ip_icmp.h>
#include <stdio.h>

static const char *description(unsigned type, unsigned code)
{
    static const char *const unreachable[] = {
        "Destination Net Unreachable", "Destination Host Unreachable",
        "Destination Protocol Unreachable", "Destination Port Unreachable",
        "Frag needed and DF set", "Source Route Failed",
        "Destination Net Unknown", "Destination Host Unknown",
        "Source Host Isolated", "Destination Net Prohibited",
        "Destination Host Prohibited", "Destination Net Unreachable for TOS",
        "Destination Host Unreachable for TOS", "Communication prohibited",
        "Host Precedence Violation", "Precedence Cutoff"
    };

    switch (type) {
    case ICMP_DEST_UNREACH:
        if (code < sizeof(unreachable) / sizeof(*unreachable))
            return unreachable[code];
        return "Destination Unreachable";
    case ICMP_TIME_EXCEEDED:
        return code == 1 ? "Frag reassembly time exceeded" : "Time to live exceeded";
    case ICMP_PARAMETERPROB: return "Parameter problem";
    case ICMP_REDIRECT: return "Redirect";
    default: return "Source Quench";
    }
}

void print_error_packet(const uint8_t *inner, size_t header, uint8_t type,
                        uint8_t code, const char *source, size_t length,
                        bool verbose)
{
    const uint8_t *request = inner + header;
    char src[INET_ADDRSTRLEN], dst[INET_ADDRSTRLEN];

    printf("%zu bytes from %s: %s\n", length, source, description(type, code));
    if (!verbose)
        return;
    inet_ntop(AF_INET, inner + 12, src, sizeof(src));
    inet_ntop(AF_INET, inner + 16, dst, sizeof(dst));
    puts("IP Hdr Dump:");
    for (size_t i = 0; i < header; i += 2)
        printf(" %04x", read16(inner + i));
    puts(" ");
    puts("Vr HL TOS  Len   ID Flg  off TTL Pro  cks      Src\tDst\tData");
    printf(" %x  %x  %02x %04x %04x   %x %04x  %02x  %02x %04x %s  %s \n",
           inner[0] >> 4, inner[0] & 15, inner[1], read16(inner + 2),
           read16(inner + 4), inner[6] >> 5, read16(inner + 6) & 0x1fff,
           inner[8], inner[9], read16(inner + 10), src, dst);
    printf("ICMP: type %u, code %u, size %zu, id 0x%04x, seq 0x%04x\n",
           request[0], request[1], read16(inner + 2) - header,
           read16(request + 4), read16(request + 6));
}
