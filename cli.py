#!/usr/bin/env python3
"""
Corvid CLI — interact with your crow.

Usage:
    python cli.py                  # check on the crow
    python cli.py feed             # feed it
    python cli.py play [type]      # play with it (chase/puzzle/tug/hide/wrestle)
    python cli.py talk             # talk to it
    python cli.py pet              # pet it
    python cli.py poke             # poke it (why would you)
    python cli.py give <thing>     # give it a gift (word, trinket, thought)
    python cli.py trade <thing>    # offer a trade — give something, get something
    python cli.py nest             # see its collection
    python cli.py status           # full status dump
    python cli.py tick [n]         # advance n time ticks
"""

import sys
import json
from crow import Crow

CROW_NAME = "unnamed"  # will be set on first run or loaded from state


def get_crow() -> Crow:
    """Load or create the crow."""
    crow = Crow()
    if crow.load():
        return crow

    # First time — choose your creature
    try:
        from creatures import SPECIES_REGISTRY
        if SPECIES_REGISTRY:
            print("=" * 50)
            print("  Choose your companion")
            print("=" * 50)
            print()
            species_list = list(SPECIES_REGISTRY.values())
            for i, spec in enumerate(species_list, 1):
                print(f"  {i}. {spec.emoji} {spec.display_name}")
                print(f"     {spec.description}")
                t = spec.starting_chemistry.get("trust", 0.1)
                c = spec.starting_chemistry.get("curiosity_trait", 0.5)
                w = spec.starting_chemistry.get("wariness", 0.2)
                print(f"     Trust: {'●' * int(t * 10)}{'○' * (10 - int(t * 10))}  "
                      f"Curiosity: {'●' * int(c * 10)}{'○' * (10 - int(c * 10))}  "
                      f"Wariness: {'●' * int(w * 10)}{'○' * (10 - int(w * 10))}")
                print()

            while True:
                choice = input(f"Pick (1-{len(species_list)}): ").strip()
                try:
                    idx = int(choice) - 1
                    if 0 <= idx < len(species_list):
                        chosen = species_list[idx]
                        break
                except ValueError:
                    pass
                print("  Try again.")

            print(f"\n  {chosen.emoji} Something stirs.")
            crow = Crow(species_id=chosen.id)
        else:
            # No species loaded — classic crow
            print("🥚 An egg cracks.")
            print("🐦‍⬛ A small black shape emerges.")
            crow = Crow()
    except ImportError:
        print("🥚 An egg cracks.")
        print("🐦‍⬛ A small black shape emerges.")
        crow = Crow()

    print("   It looks at you.")
    print("   It has opinions already.")
    print()

    name = input("What will you name it? > ").strip()
    if not name:
        name = crow.species.display_name if crow.species else "Corvid"
    crow.name = name
    crow.save()
    print(f"\n{name} tilts its head. Acceptable.")
    return crow


def show_status(crow: Crow, brief: bool = True):
    """Display crow status."""
    status = crow.status()
    portrait = crow.portrait()

    print(f"\n  {portrait}")
    print(f"  Age: {status['age_hours']:.1f} hours")
    print(f"  Interactions: {status['total_interactions']}")
    print(f"  Last seen: {status['minutes_since_interaction']:.0f} minutes ago")
    print(f"  Collection: {status['collection_size']} items")

    if not brief:
        print(f"\n  Chemistry:")
        drives = status["drives"]
        bars = {
            "hunger":    "🍖",
            "energy":    "⚡",
            "happiness": "✨",
            "stress":    "💢",
            "curiosity": "🔍",
            "trust":     "🤝",
            "wariness":  "👀",
            "loneliness":"🌧️",
            "boredom":   "😑",
        }
        for drive, emoji in bars.items():
            val = drives.get(drive, 0)
            bar = "█" * int(val * 20) + "░" * (20 - int(val * 20))
            print(f"    {emoji} {drive:12s} [{bar}] {val:.2f}")

        print(f"\n  Nest: {status['nest']}")
    print()


def main():
    crow = get_crow()

    if len(sys.argv) < 2:
        # Just checking in
        events = crow.tick(1)
        for e in events:
            print(f"  {e['message']}")
        show_status(crow)
        crow.save()
        return

    cmd = sys.argv[1].lower()

    if cmd == "status":
        show_status(crow, brief=False)
        return

    if cmd == "discord":
        # Discord-formatted status for copy/paste or piping
        status = crow.status()
        portrait = crow.portrait()
        drives = status["drives"]
        bars = {
            "hunger":    "🍖",
            "energy":    "⚡",
            "happiness": "✨",
            "stress":    "💢",
            "curiosity": "🔍",
            "trust":     "🤝",
            "wariness":  "👀",
            "loneliness":"🌧️",
            "boredom":   "😑",
        }
        lines = [f"{portrait}"]
        lines.append(f"Age: {status['age_hours']:.1f}h  |  Collection: {status['collection_size']} items  |  Interactions: {status['total_interactions']}")
        lines.append("")
        lines.append("⚗️ **Chemistry**")
        lines.append("```")
        for drive, emoji in bars.items():
            val = drives.get(drive, 0)
            bar = "█" * int(val * 20) + "░" * (20 - int(val * 20))
            lines.append(f"{emoji} {drive:12s} [{bar}] {val:.2f}")
        lines.append("```")
        # Nest summary
        treasured = status.get("treasured_count", 0)
        words = sum(1 for t in crow.collection.trinkets if t.source == "found_word")
        objects = sum(1 for t in crow.collection.trinkets if t.source == "found_object")
        fragments = sum(1 for t in crow.collection.trinkets if t.source == "overheard")
        trades = sum(1 for t in crow.collection.trinkets if t.source == "trade")
        gifts = sum(1 for t in crow.collection.trinkets if t.source.startswith("gift_from_"))
        nest_parts = []
        if words: nest_parts.append(f"{words} words")
        if objects: nest_parts.append(f"{objects} objects")
        if fragments: nest_parts.append(f"{fragments} fragments")
        if trades: nest_parts.append(f"{trades} traded")
        if gifts: nest_parts.append(f"{gifts} gifts")
        lines.append(f"🪺 **Nest:** {', '.join(nest_parts)}")
        if treasured:
            lines.append(f"⭐ {treasured} treasured")
        shiniest = max(crow.collection.trinkets, key=lambda t: t.effective_value) if crow.collection.trinkets else None
        if shiniest:
            lines.append(f"💎 Most prized: \"{shiniest.content}\"")
        print("\n".join(lines))
        return

    if cmd == "nest":
        print(f"\n  {crow.collection.nest_description()}")
        if crow.collection.trinkets:
            print("\n  Recent items:")
            for t in sorted(crow.collection.trinkets,
                          key=lambda x: x.collected_at, reverse=True)[:10]:
                sparkle = "✨" if t.sparkle > 0.8 else "·"
                print(f"    {sparkle} \"{t.content}\" ({t.source})")
        print()
        return

    if cmd == "tick":
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 5
        events = crow.tick(n)
        for e in events:
            print(f"  {e['message']}")
        show_status(crow)
        crow.save()
        return

    if cmd in ("feed", "talk", "pet", "poke"):
        event = crow.interact(cmd)
        print(f"\n  {event['message']}")
        print(f"  Mood: {event['mood']}")

        # If it gifted something, highlight it
        if event.get("is_gift"):
            print(f"  🎁 Gift!")

        show_status(crow, brief=True)
        crow.save()
        return

    if cmd == "play":
        play_types = ["chase", "puzzle", "tug", "hide", "wrestle"]
        play_type = sys.argv[2].lower() if len(sys.argv) > 2 else None
        if play_type and play_type not in play_types:
            print(f"\n  Unknown play type: {play_type}")
            print(f"  Try: {', '.join(play_types)}")
            return
        event = crow.play_specific(play_type) if play_type else crow.play_specific()
        print(f"\n  [{event['play_type'].upper()}]")
        print(f"  {event['message']}")
        print(f"  Mood: {event['mood']}")
        show_status(crow, brief=True)
        crow.save()
        return

    # Give a gift to the crow
    if cmd == "give":
        if len(sys.argv) < 3:
            print("\n  Give what? Usage: python cli.py give <word or phrase>")
            return
        gift = " ".join(sys.argv[2:])
        if len(gift) > 100:
            print("\n  That's too much. Keep it small — a word, a trinket, a thought.")
            return
        event = crow.receive_gift(gift)
        print(f"\n  {event['message']}")
        print(f"  Mood: {event['mood']}")
        if event.get("accepted"):
            print(f"  🎁 Added to nest!")
        show_status(crow, brief=True)
        crow.save()
        return

    # Trade — offer something in exchange for something from the nest
    if cmd == "trade":
        if len(sys.argv) < 3:
            print("\n  Trade what? Usage: python cli.py trade <word or phrase>")
            print("  Scrit picks something from his nest. You offer yours.")
            print("  He decides if the swap is worth it.")
            return
        offered = " ".join(sys.argv[2:])
        if len(offered) > 100:
            print("\n  Keep it small — a word, a trinket, a thought.")
            return
        event = crow.propose_trade(offered)
        print(f"\n  {event['message']}")
        print(f"  Mood: {event['mood']}")
        if event.get("accepted"):
            print(f"  🔄 Trade complete!")
            print(f"  You gave: \"{event['scrit_gets']}\"")
            print(f"  You got:  \"{event['you_get']}\"")
            if event.get("was_treasured"):
                print(f"  ⭐ That was a treasured item. He must have really wanted yours.")
        else:
            if event.get("his_offering"):
                print(f"  He was considering \"{event['his_offering']}\" but decided against it.")
        show_status(crow, brief=True)
        crow.save()
        return

    # Accept gift — marks the last gifted item as accepted
    if cmd == "accept":
        # Find last gifted trinket
        recent_gifts = [t for t in crow.collection.trinkets
                       if t.times_shown > 0 and not t.accepted and not t.declined]
        if recent_gifts:
            trinket = max(recent_gifts, key=lambda t: t.times_shown)
            crow.collection.accept_gift(trinket.content)
            event = crow.interact("gift_accepted")
            print(f"\n  You accept \"{trinket.content}\".")
            print(f"  {event['message']}")
            print(f"  Mood: {event['mood']}")
        else:
            print("\n  Nothing to accept right now.")
        crow.save()
        return

    # Decline gift
    if cmd == "decline":
        recent_gifts = [t for t in crow.collection.trinkets
                       if t.times_shown > 0 and not t.accepted and not t.declined]
        if recent_gifts:
            trinket = max(recent_gifts, key=lambda t: t.times_shown)
            crow.collection.decline_gift(trinket.content)
            event = crow.interact("gift_declined")
            print(f"\n  You decline \"{trinket.content}\".")
            print(f"  {event['message']}")
            print(f"  Mood: {event['mood']}")
        else:
            print("\n  Nothing to decline right now.")
        crow.save()
        return

    # Archaeology — emotional history of the collection
    if cmd == "history":
        entries = crow.collection.archaeology()
        if not entries:
            print("\n  No collection history yet.")
        else:
            print(f"\n  📜 {crow.name}'s Collection History:")
            print(f"  {'─' * 60}")
            for e in entries:
                flags = ""
                if e.get("treasured"):
                    flags += " ⭐"
                if e.get("accepted"):
                    flags += " 💝"
                mood = e.get("mood", "neutral")
                dom = e.get("dominant_feeling", "")
                dom_str = f" ({dom})" if dom else ""
                age = e.get("age_hours", 0)
                if age < 1:
                    age_str = f"{int(age * 60)}m"
                elif age < 24:
                    age_str = f"{age:.1f}h"
                else:
                    age_str = f"{age / 24:.1f}d"
                print(f"    {age_str:>6s}  \"{e['item']}\" — {mood}{dom_str}{flags}")
            print(f"  {'─' * 60}")
            treasured = sum(1 for e in entries if e.get("treasured"))
            accepted = sum(1 for e in entries if e.get("accepted"))
            print(f"  {len(entries)} items | {treasured} treasured | {accepted} accepted gifts")
        print()
        return

    print(f"Unknown command: {cmd}")
    print("Try: feed, play [type], talk, pet, poke, give, trade, nest, status, history, accept, decline, tick")
    print("Play types: chase, puzzle, tug, hide, wrestle")


if __name__ == "__main__":
    main()
