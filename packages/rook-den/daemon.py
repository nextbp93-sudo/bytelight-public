#!/usr/bin/env python3
"""
Corvid Daemon — keeps the crow alive between interactions.
Runs as a background process, ticking the crow periodically.
Saves state every tick cycle.

Can also be called once for a single tick (for heartbeat integration).
"""

import sys
import time
import signal
import json
from crow import Crow

TICK_INTERVAL = 300  # 5 minutes between ticks
SAVE_INTERVAL = 300  # save every 5 minutes


def single_tick():
    """Run a single tick and print status. For heartbeat integration."""
    crow = Crow()
    if not crow.load():
        print(json.dumps({"error": "No crow exists. Run cli.py to create one."}))
        return

    events = crow.tick(1)
    crow.save()

    drives = crow.biochem.get_drive_state()
    output = {
        "name": crow.name,
        "mood": crow.biochem.get_mood_summary(),
        "portrait": crow.portrait(),
        "is_sleeping": crow.is_sleeping,
        "events": [e.get("message", "") for e in events],
        "collection_size": len(crow.collection.trinkets),
        "total_interactions": crow.total_interactions,
        "drives": {
            "hunger": round(drives["hunger"], 2),
            "energy": round(drives["energy"], 2),
            "happiness": round(drives["happiness"], 2),
            "stress": round(drives["stress"], 2),
            "curiosity": round(drives["curiosity"], 2),
            "trust": round(drives["trust"], 2),
            "loneliness": round(drives["loneliness"], 2),
            "boredom": round(drives["boredom"], 2),
        },
        "alerts": [],
    }

    # Generate alerts for heartbeat
    if drives["hunger"] > 0.6:
        output["alerts"].append("hungry")
    if drives["loneliness"] > 0.5:
        output["alerts"].append("lonely")
    if drives["stress"] > 0.7:
        output["alerts"].append("stressed")
    if drives["boredom"] > 0.7:
        output["alerts"].append("bored")
    if drives["happiness"] < 0.1:
        output["alerts"].append("unhappy")

    print(json.dumps(output))


def run_daemon():
    """Run the continuous daemon."""
    crow = Crow()
    if not crow.load():
        print("No crow exists. Run cli.py to create one first.")
        sys.exit(1)

    print(f"🐦‍⬛ Corvid daemon started. Watching over {crow.name}.")
    print(f"   Tick interval: {TICK_INTERVAL}s")

    import threading
    stop_event = threading.Event()

    def handle_signal(signum, frame):
        print(f"\n   {crow.name} noticed you leaving.")
        crow.save()
        stop_event.set()

    signal.signal(signal.SIGTERM, handle_signal)
    signal.signal(signal.SIGINT, handle_signal)

    last_save = time.time()

    while not stop_event.is_set():
        try:
            # Reload from disk before each tick to pick up CLI changes.
            # This prevents the daemon from overwriting state saved by
            # interactive CLI sessions (the race condition).
            # catch_up=False because the daemon handles its own ticking.
            crow.load(catch_up=False)

            events = crow.tick(1)

            # Always save after tick — we're the authoritative writer
            # between ticks, and we just loaded the latest state.
            crow.save()
            last_save = time.time()

            for event in events:
                msg = event.get("message", "")
                if msg:
                    timestamp = time.strftime("%H:%M")
                    print(f"  [{timestamp}] {msg}")

            # Sleep in short intervals so we respond to signals quickly
            stop_event.wait(timeout=TICK_INTERVAL)

        except KeyboardInterrupt:
            break

    crow.save()
    print(f"   {crow.name} state saved. Daemon stopped.")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "tick":
        single_tick()
    else:
        run_daemon()
