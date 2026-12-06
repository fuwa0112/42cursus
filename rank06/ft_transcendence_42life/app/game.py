"""Read and finish saved v0.2 runs and matches with their frozen question decks."""

def card_view(card):
    return {k:card[k] for k in ("chapter","question","options","hint")}

