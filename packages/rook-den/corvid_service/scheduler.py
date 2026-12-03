"""Run as exactly one process in production. Database write locking prevents duplicate ticks."""
import time
from .storage import init_db
from .service import PetNotReady, pet_service
from .config import settings
def main():
    init_db()
    while True:
        try: pet_service.tick_due()
        except PetNotReady: pass
        time.sleep(max(30, settings.tick_minutes * 60))
if __name__ == "__main__": main()
