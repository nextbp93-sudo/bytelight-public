#!/usr/bin/env python3
"""
Feed a conversation fragment to Scrit.
He decides if it's shiny enough to keep.

Usage:
    python feed_fragment.py "interesting phrase here"
    python feed_fragment.py "some words" --source "discord:nest"
    echo "words" | python feed_fragment.py --stdin
"""

import sys
import json
import argparse
from crow import Crow


def main():
    parser = argparse.ArgumentParser(description="Feed a fragment to Scrit")
    parser.add_argument("text", nargs="?", help="The fragment text")
    parser.add_argument("--source", default="overheard", help="Where it came from")
    parser.add_argument("--stdin", action="store_true", help="Read from stdin")
    args = parser.parse_args()

    if args.stdin:
        text = sys.stdin.read().strip()
    elif args.text:
        text = args.text
    else:
        print("No text provided.")
        sys.exit(1)

    if not text:
        sys.exit(0)

    crow = Crow()
    if not crow.load():
        print(json.dumps({"error": "No crow exists"}))
        sys.exit(1)

    mood = crow.biochem.get_mood_summary()
    chem_state = crow.biochem.get_state()
    trinket = crow.collection.collect_fragment(
        text, source=args.source, mood=mood, chem_state=chem_state
    )

    if trinket:
        crow.save()
        print(json.dumps({
            "collected": True,
            "item": trinket.content,
            "mood_when_found": mood,
            "collection_size": len(crow.collection.trinkets),
        }))
    else:
        print(json.dumps({
            "collected": False,
            "reason": "not shiny enough or duplicate",
        }))


if __name__ == "__main__":
    main()
