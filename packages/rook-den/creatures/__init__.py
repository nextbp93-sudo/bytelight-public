from .base import CreatureSpecies, PlayType, SPECIES_REGISTRY

# Import all species to trigger registration
from . import corvid
from . import fox
from . import cat
from . import serpent
from . import moth
from . import monster
# template is not imported — it's a starting point for custom species

__all__ = ["CreatureSpecies", "PlayType", "SPECIES_REGISTRY"]
