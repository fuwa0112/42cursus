NAME := ft_ping
CC := cc
CPPFLAGS += -D_GNU_SOURCE -Iinclude
CFLAGS += -std=c99 -Wall -Wextra -Werror -O2
LDLIBS += -lm -lrt
BUILD := build
SRC := src/main.c src/options.c src/loop.c src/packet.c src/diagnostic.c src/stats.c
OBJ := $(SRC:src/%.c=$(BUILD)/%.o)
DEPS := $(OBJ:.o=.d)

.PHONY: all bonus clean fclean re test test-live
all: $(NAME)
bonus: $(NAME)

$(NAME): $(OBJ)
	$(CC) $(LDFLAGS) $^ $(LDLIBS) -o $@

$(BUILD)/%.o: src/%.c | $(BUILD)
	$(CC) $(CPPFLAGS) $(CFLAGS) -MMD -MP -c $< -o $@

$(BUILD):
	mkdir -p $@

$(BUILD)/packet_test: tests/packet_test.c $(BUILD)/packet.o $(BUILD)/stats.o $(BUILD)/diagnostic.o include/ft_ping.h
	$(CC) $(CPPFLAGS) $(CFLAGS) -UNDEBUG $(LDFLAGS) $(filter-out %.h,$^) $(LDLIBS) -o $@

$(BUILD)/loop_test: tests/loop_test.c $(BUILD)/loop.o $(BUILD)/packet.o $(BUILD)/stats.o $(BUILD)/diagnostic.o include/ft_ping.h
	$(CC) $(CPPFLAGS) $(CFLAGS) -UNDEBUG $(LDFLAGS) -Wl,--wrap=sendto $(filter-out %.h,$^) $(LDLIBS) -o $@

test: $(NAME) $(BUILD)/packet_test $(BUILD)/loop_test
	sh tests/offline.sh

test-live: $(NAME)
	sh tests/live.sh

clean:
	$(RM) -r $(BUILD)

fclean: clean
	$(RM) $(NAME)

re: fclean
	$(MAKE) all

-include $(DEPS)
