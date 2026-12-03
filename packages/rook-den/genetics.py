"""
Corvid Genetics System
Mendelian inheritance with dominant/recessive alleles.
4 base hues × 4 shade tiers for color. Separate pattern and eye color genes.
Chemistry baselines and body proportions are continuous heritable traits.

Every creature carries hidden potential. The reject from a breeding program
might produce the rarest creature anyone's seen.
"""

import random
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
from enum import Enum


# =============================================================================
# Color System — 4 base hues × 4 shade tiers
# =============================================================================

class Shade(Enum):
    """Shade tiers with dominance hierarchy."""
    STANDARD = 0   # Dominant
    PASTEL = 1     # Recessive
    JEWEL = 2      # Recessive
    VOID = 3       # Ultra-rare recessive

    @property
    def is_dominant(self) -> bool:
        return self == Shade.STANDARD

    @property
    def rarity_label(self) -> str:
        return {
            Shade.STANDARD: "common",
            Shade.PASTEL: "uncommon",
            Shade.JEWEL: "rare",
            Shade.VOID: "legendary",
        }[self]


class BaseHue(Enum):
    """Four base hue families."""
    BLACK = "black"
    BROWN = "brown"
    RED = "red"
    WHITE = "white"


# Full color name lookup: (BaseHue, Shade) -> display name
COLOR_NAMES: Dict[Tuple[BaseHue, Shade], str] = {
    (BaseHue.BLACK, Shade.STANDARD): "Black",
    (BaseHue.BLACK, Shade.PASTEL): "Ash",
    (BaseHue.BLACK, Shade.JEWEL): "Obsidian",
    (BaseHue.BLACK, Shade.VOID): "Abyssal",

    (BaseHue.BROWN, Shade.STANDARD): "Brown",
    (BaseHue.BROWN, Shade.PASTEL): "Sandy",
    (BaseHue.BROWN, Shade.JEWEL): "Mahogany",
    (BaseHue.BROWN, Shade.VOID): "Petrichor",

    (BaseHue.RED, Shade.STANDARD): "Red",
    (BaseHue.RED, Shade.PASTEL): "Rose",
    (BaseHue.RED, Shade.JEWEL): "Crimson",
    (BaseHue.RED, Shade.VOID): "Sanguine",

    (BaseHue.WHITE, Shade.STANDARD): "White",
    (BaseHue.WHITE, Shade.PASTEL): "Cream",
    (BaseHue.WHITE, Shade.JEWEL): "Ivory",
    (BaseHue.WHITE, Shade.VOID): "Celestial",
}


@dataclass(frozen=True)
class ColorAllele:
    """A single color allele — hue + shade combined."""
    hue: BaseHue
    shade: Shade

    @property
    def name(self) -> str:
        return COLOR_NAMES.get((self.hue, self.shade), f"{self.shade.name} {self.hue.value}")

    @property
    def is_dominant(self) -> bool:
        return self.shade.is_dominant

    def dominates(self, other: "ColorAllele") -> bool:
        """Standard dominates all recessives. Among recessives, neither dominates."""
        if self.shade == Shade.STANDARD and other.shade != Shade.STANDARD:
            return True
        return False

    def to_dict(self) -> dict:
        return {"hue": self.hue.value, "shade": self.shade.name}

    @classmethod
    def from_dict(cls, d: dict) -> "ColorAllele":
        return cls(hue=BaseHue(d["hue"]), shade=Shade[d["shade"]])


# =============================================================================
# Pattern System
# =============================================================================

class PatternType(Enum):
    """Pattern alleles — must be cross-species legible."""
    SOLID = "solid"                 # No pattern (dominant)
    PIEBALD = "piebald"            # Irregular white patches
    IRIDESCENT = "iridescent"      # Shimmer/color shift
    BIOLUMINESCENT = "bioluminescent"  # Glowing markings
    SPOTTED = "spotted"            # Spots/dapples
    STRIPED = "striped"            # Stripes/bands
    RAINBOW = "rainbow"            # Prismatic color shift across body (rare)
    GALAXY = "galaxy"              # Dark with starfield specks (ultra-rare)
    CHIMERIC = "chimeric"          # Split two-tone (ultra-rare)

    @property
    def is_dominant(self) -> bool:
        return self == PatternType.SOLID

    @property
    def rarity_tier(self) -> str:
        if self == PatternType.SOLID:
            return "common"
        if self in (PatternType.PIEBALD, PatternType.SPOTTED, PatternType.STRIPED):
            return "uncommon"
        if self in (PatternType.IRIDESCENT, PatternType.BIOLUMINESCENT, PatternType.RAINBOW):
            return "rare"
        return "legendary"  # GALAXY, CHIMERIC


@dataclass(frozen=True)
class PatternAllele:
    """A single pattern allele."""
    pattern: PatternType

    @property
    def name(self) -> str:
        return self.pattern.value.capitalize()

    @property
    def is_dominant(self) -> bool:
        return self.pattern.is_dominant

    def dominates(self, other: "PatternAllele") -> bool:
        if self.pattern == PatternType.SOLID and other.pattern != PatternType.SOLID:
            return True
        return False

    def to_dict(self) -> dict:
        return {"pattern": self.pattern.value}

    @classmethod
    def from_dict(cls, d: dict) -> "PatternAllele":
        return cls(pattern=PatternType(d["pattern"]))


# =============================================================================
# Eye Color System
# =============================================================================

class EyeColor(Enum):
    """Eye color alleles."""
    DARK = "dark"                   # Dominant — black/dark brown
    AMBER = "amber"                 # Recessive
    GREEN = "green"                 # Recessive
    BLUE = "blue"                   # Recessive
    HETEROCHROMIA = "heterochromia"  # Rare recessive
    GALAXY = "galaxy"               # Ultra-rare — dark with starfield specks

    @property
    def is_dominant(self) -> bool:
        return self == EyeColor.DARK

    @property
    def rarity_tier(self) -> str:
        if self == EyeColor.DARK:
            return "common"
        if self in (EyeColor.AMBER, EyeColor.GREEN, EyeColor.BLUE):
            return "uncommon"
        if self == EyeColor.HETEROCHROMIA:
            return "rare"
        return "legendary"  # GALAXY


@dataclass(frozen=True)
class EyeAllele:
    """A single eye color allele."""
    color: EyeColor

    @property
    def name(self) -> str:
        return self.color.value.capitalize()

    @property
    def is_dominant(self) -> bool:
        return self.color.is_dominant

    def dominates(self, other: "EyeAllele") -> bool:
        if self.color == EyeColor.DARK and other.color != EyeColor.DARK:
            return True
        return False

    def to_dict(self) -> dict:
        return {"color": self.color.value}

    @classmethod
    def from_dict(cls, d: dict) -> "EyeAllele":
        return cls(color=EyeColor(d["color"]))


# =============================================================================
# Diploid Trait — pair of alleles with phenotype resolution
# =============================================================================

@dataclass
class DiploidTrait:
    """
    A pair of alleles for one trait. Phenotype is what's visible.
    Genotype is what's inheritable.
    """
    allele_a: object  # ColorAllele, PatternAllele, or EyeAllele
    allele_b: object

    @property
    def phenotype(self):
        """What's visible — dominant masks recessive."""
        if self.allele_a.dominates(self.allele_b):
            return self.allele_a
        if self.allele_b.dominates(self.allele_a):
            return self.allele_b
        # Neither dominates (both recessive, same or different)
        # If same: express it. If different: first one wins (codominance simplification)
        if type(self.allele_a) == type(self.allele_b):
            # Same type of allele — check if they match
            if self.allele_a == self.allele_b:
                return self.allele_a
            # Two different recessives: partial dominance — first allele wins
            # (simplification: in a real system this would be codominance)
            return self.allele_a
        return self.allele_a

    @property
    def is_homozygous(self) -> bool:
        return self.allele_a == self.allele_b

    @property
    def is_carrier(self) -> bool:
        """Carrying a recessive that isn't showing."""
        if self.allele_a.is_dominant and not self.allele_b.is_dominant:
            return True
        if self.allele_b.is_dominant and not self.allele_a.is_dominant:
            return True
        return False

    def inherit_one(self) -> object:
        """Randomly pass one allele to offspring (meiosis)."""
        return random.choice([self.allele_a, self.allele_b])

    def to_dict(self) -> dict:
        return {
            "a": self.allele_a.to_dict(),
            "b": self.allele_b.to_dict(),
        }


# =============================================================================
# Body Proportions — continuous heritable traits
# =============================================================================

@dataclass
class BodyProportions:
    """
    Continuous traits that define physical shape.
    Values are floats centered around 1.0 (species default).
    < 1.0 = smaller/shorter, > 1.0 = larger/longer.
    """
    torso_length: float = 1.0
    leg_ratio: float = 1.0
    wing_span: float = 1.0
    head_size: float = 1.0
    tail_length: float = 1.0
    body_thickness: float = 1.0

    def blend_with(self, other: "BodyProportions",
                   mutation_chance: float = 0.05,
                   mutation_range: float = 0.15) -> "BodyProportions":
        """Create offspring proportions by blending two parents with mutation noise."""
        result = {}
        for attr in ("torso_length", "leg_ratio", "wing_span",
                      "head_size", "tail_length", "body_thickness"):
            parent_a = getattr(self, attr)
            parent_b = getattr(other, attr)
            # Blend with slight randomness
            blend = (parent_a + parent_b) / 2.0 + random.gauss(0, 0.05)
            # Mutation: rare jump outside normal range
            if random.random() < mutation_chance:
                blend += random.uniform(-mutation_range, mutation_range)
            # Clamp to reasonable range
            result[attr] = max(0.5, min(1.5, blend))
        return BodyProportions(**result)

    def to_dict(self) -> dict:
        return {
            "torso_length": round(self.torso_length, 4),
            "leg_ratio": round(self.leg_ratio, 4),
            "wing_span": round(self.wing_span, 4),
            "head_size": round(self.head_size, 4),
            "tail_length": round(self.tail_length, 4),
            "body_thickness": round(self.body_thickness, 4),
        }

    @classmethod
    def from_dict(cls, d: dict) -> "BodyProportions":
        return cls(**{k: d.get(k, 1.0) for k in
                      ("torso_length", "leg_ratio", "wing_span",
                       "head_size", "tail_length", "body_thickness")})


# =============================================================================
# Chemistry Baselines — heritable temperament
# =============================================================================

@dataclass
class ChemistryBaselines:
    """
    Heritable chemistry starting points. This IS genetic temperament.
    A high-dopamine parent tends to produce high-dopamine offspring.
    """
    baselines: Dict[str, float] = field(default_factory=dict)

    # Default baselines (used for first-gen creatures)
    DEFAULT_BASELINES = {
        "glucose": 0.7,
        "cortisol": 0.1,
        "dopamine": 0.3,
        "oxytocin": 0.2,
        "serotonin": 0.4,
        "hunger": 0.2,
        "boredom": 0.1,
        "loneliness": 0.2,
        "fatigue": 0.1,
        "trust": 0.1,
        "wariness": 0.2,
        "curiosity_trait": 0.5,
    }

    def __post_init__(self):
        if not self.baselines:
            self.baselines = dict(self.DEFAULT_BASELINES)

    def blend_with(self, other: "ChemistryBaselines",
                   mutation_chance: float = 0.08,
                   mutation_range: float = 0.1) -> "ChemistryBaselines":
        """Blend two parents' chemistry baselines for offspring."""
        result = {}
        all_keys = set(self.baselines.keys()) | set(other.baselines.keys())
        for key in all_keys:
            val_a = self.baselines.get(key, 0.5)
            val_b = other.baselines.get(key, 0.5)
            blend = (val_a + val_b) / 2.0 + random.gauss(0, 0.03)
            if random.random() < mutation_chance:
                blend += random.uniform(-mutation_range, mutation_range)
            result[key] = max(0.0, min(1.0, round(blend, 4)))
        return ChemistryBaselines(baselines=result)

    def to_dict(self) -> dict:
        return dict(self.baselines)

    @classmethod
    def from_dict(cls, d: dict) -> "ChemistryBaselines":
        return cls(baselines=dict(d))


# =============================================================================
# Attraction — what a creature looks for in a mate
# =============================================================================

@dataclass
class AttractionProfile:
    """
    What this creature is attracted to in potential mates.
    Vector: 2-3 chemicals it's drawn to.
    Range: how close the match needs to be (lower = pickier).
    """
    # Chemical names this creature finds attractive in mates
    attracted_to: List[str] = field(default_factory=list)
    # How flexible the creature is (0.0 = exact match only, 1.0 = anything goes)
    range_tolerance: float = 0.5

    def __post_init__(self):
        if not self.attracted_to:
            # Default: attracted to high dopamine and oxytocin
            self.attracted_to = random.sample(
                ["dopamine", "oxytocin", "serotonin", "curiosity_trait",
                 "trust", "adrenaline"],
                k=random.randint(2, 3)
            )
            self.range_tolerance = random.uniform(0.3, 0.7)

    def check_attraction(self, mate_chemistry: Dict[str, float],
                         same_species: bool = True) -> float:
        """
        How attracted this creature is to a potential mate based on
        their chemistry levels. Returns 0.0-1.0 attraction score.
        """
        if not self.attracted_to:
            return 0.5

        total_match = 0.0
        for chem in self.attracted_to:
            level = mate_chemistry.get(chem, 0.0)
            # Higher level of the attractive chemical = more attractive
            total_match += level

        avg_match = total_match / len(self.attracted_to)

        # Same-species bonus (lower threshold needed)
        if same_species:
            avg_match += 0.15

        # Apply tolerance — more tolerant creatures are easier to attract
        score = avg_match * (0.5 + self.range_tolerance * 0.5)

        return max(0.0, min(1.0, score))

    def blend_with(self, other: "AttractionProfile") -> "AttractionProfile":
        """Inherit attraction preferences from parents."""
        # Mix attracted_to from both parents
        all_chems = list(set(self.attracted_to + other.attracted_to))
        n_chems = random.randint(2, min(3, len(all_chems)))
        new_attracted = random.sample(all_chems, n_chems)

        # Blend tolerance
        new_tolerance = (self.range_tolerance + other.range_tolerance) / 2.0
        new_tolerance += random.gauss(0, 0.05)
        new_tolerance = max(0.1, min(0.9, new_tolerance))

        return AttractionProfile(
            attracted_to=new_attracted,
            range_tolerance=new_tolerance,
        )

    def to_dict(self) -> dict:
        return {
            "attracted_to": self.attracted_to,
            "range_tolerance": round(self.range_tolerance, 4),
        }

    @classmethod
    def from_dict(cls, d: dict) -> "AttractionProfile":
        return cls(
            attracted_to=d.get("attracted_to", []),
            range_tolerance=d.get("range_tolerance", 0.5),
        )


# =============================================================================
# Genome — the complete genetic profile of a creature
# =============================================================================

@dataclass
class Genome:
    """
    Complete genetic makeup of a creature.
    Everything heritable lives here.
    """
    # Discrete Mendelian traits
    body_color: DiploidTrait = None
    pattern: DiploidTrait = None
    eye_color: DiploidTrait = None

    # Continuous heritable traits
    proportions: BodyProportions = None
    chemistry_baselines: ChemistryBaselines = None
    attraction: AttractionProfile = None

    # Lifecycle
    longevity: float = 1.0  # Modifier on aging rate. Higher = longer lived
    size: float = 1.0       # Overall body size

    # Species
    species_id: str = "corvid"

    # Generation tracking
    generation: int = 0
    parent_a_name: Optional[str] = None
    parent_b_name: Optional[str] = None

    def __post_init__(self):
        """Initialize with random genetics if not provided."""
        if self.body_color is None:
            self.body_color = _random_color_trait()
        if self.pattern is None:
            self.pattern = _random_pattern_trait()
        if self.eye_color is None:
            self.eye_color = _random_eye_trait()
        if self.proportions is None:
            self.proportions = BodyProportions()
        if self.chemistry_baselines is None:
            self.chemistry_baselines = ChemistryBaselines()
        if self.attraction is None:
            self.attraction = AttractionProfile()

    @property
    def phenotype_summary(self) -> str:
        """Human-readable appearance description."""
        color = self.body_color.phenotype.name
        pattern = self.pattern.phenotype.name
        eyes = self.eye_color.phenotype.name
        pattern_str = f" {pattern}" if pattern != "Solid" else ""
        return f"{color}{pattern_str}, {eyes} eyes"

    @property
    def rarity_score(self) -> int:
        """
        How rare this creature's visible traits are.
        0 = common, higher = rarer.
        """
        score = 0
        # Color rarity
        color_shade = self.body_color.phenotype.shade
        score += {Shade.STANDARD: 0, Shade.PASTEL: 1,
                  Shade.JEWEL: 2, Shade.VOID: 4}[color_shade]
        # Pattern rarity
        pattern = self.pattern.phenotype.pattern
        score += {"common": 0, "uncommon": 1,
                  "rare": 2, "legendary": 4}[pattern.rarity_tier]
        # Eye rarity
        eye = self.eye_color.phenotype.color
        score += {"common": 0, "uncommon": 1,
                  "rare": 2, "legendary": 4}[eye.rarity_tier]
        return score

    @property
    def carrier_secrets(self) -> List[str]:
        """
        What recessives this creature is hiding.
        Only visible to the breeding system, never to the player.
        """
        secrets = []
        if self.body_color.is_carrier:
            hidden = (self.body_color.allele_b
                      if self.body_color.allele_a.is_dominant
                      else self.body_color.allele_a)
            secrets.append(f"Carries {hidden.name} body color")
        if self.pattern.is_carrier:
            hidden = (self.pattern.allele_b
                      if self.pattern.allele_a.is_dominant
                      else self.pattern.allele_a)
            secrets.append(f"Carries {hidden.name} pattern")
        if self.eye_color.is_carrier:
            hidden = (self.eye_color.allele_b
                      if self.eye_color.allele_a.is_dominant
                      else self.eye_color.allele_a)
            secrets.append(f"Carries {hidden.name} eyes")
        return secrets

    def to_dict(self) -> dict:
        """Serialize genome for persistence."""
        return {
            "body_color": self.body_color.to_dict(),
            "pattern": self.pattern.to_dict(),
            "eye_color": self.eye_color.to_dict(),
            "proportions": self.proportions.to_dict(),
            "chemistry_baselines": self.chemistry_baselines.to_dict(),
            "attraction": self.attraction.to_dict(),
            "longevity": round(self.longevity, 4),
            "size": round(self.size, 4),
            "species_id": self.species_id,
            "generation": self.generation,
            "parent_a_name": self.parent_a_name,
            "parent_b_name": self.parent_b_name,
        }

    @classmethod
    def from_dict(cls, d: dict) -> "Genome":
        """Deserialize genome from saved state."""
        body_a = ColorAllele.from_dict(d["body_color"]["a"])
        body_b = ColorAllele.from_dict(d["body_color"]["b"])
        pat_a = PatternAllele.from_dict(d["pattern"]["a"])
        pat_b = PatternAllele.from_dict(d["pattern"]["b"])
        eye_a = EyeAllele.from_dict(d["eye_color"]["a"])
        eye_b = EyeAllele.from_dict(d["eye_color"]["b"])

        return cls(
            body_color=DiploidTrait(body_a, body_b),
            pattern=DiploidTrait(pat_a, pat_b),
            eye_color=DiploidTrait(eye_a, eye_b),
            proportions=BodyProportions.from_dict(d.get("proportions", {})),
            chemistry_baselines=ChemistryBaselines.from_dict(
                d.get("chemistry_baselines", {})),
            attraction=AttractionProfile.from_dict(d.get("attraction", {})),
            longevity=d.get("longevity", 1.0),
            size=d.get("size", 1.0),
            species_id=d.get("species_id", "corvid"),
            generation=d.get("generation", 0),
            parent_a_name=d.get("parent_a_name"),
            parent_b_name=d.get("parent_b_name"),
        )


# =============================================================================
# Breeding — produce offspring genome from two parents
# =============================================================================

def breed(parent_a: Genome, parent_b: Genome,
          mutation_boost: float = 0.0) -> Genome:
    """
    Produce an offspring genome from two parent genomes.
    Mendelian inheritance for discrete traits.
    Blending with noise for continuous traits.

    mutation_boost: additional mutation chance (from items, events)
    """
    base_mutation_chance = 0.05 + mutation_boost

    # Discrete traits — Mendelian inheritance (one allele from each parent)
    child_body_color = DiploidTrait(
        parent_a.body_color.inherit_one(),
        parent_b.body_color.inherit_one(),
    )
    child_pattern = DiploidTrait(
        parent_a.pattern.inherit_one(),
        parent_b.pattern.inherit_one(),
    )
    child_eye_color = DiploidTrait(
        parent_a.eye_color.inherit_one(),
        parent_b.eye_color.inherit_one(),
    )

    # Apply de novo mutations on discrete traits (very rare)
    if random.random() < base_mutation_chance * 0.5:
        # Mutate one allele of one trait
        trait_to_mutate = random.choice(["body_color", "pattern", "eye_color"])
        if trait_to_mutate == "body_color":
            mutant_allele = _random_color_allele(bias_rare=True)
            if random.random() < 0.5:
                child_body_color = DiploidTrait(mutant_allele, child_body_color.allele_b)
            else:
                child_body_color = DiploidTrait(child_body_color.allele_a, mutant_allele)
        elif trait_to_mutate == "pattern":
            mutant_allele = _random_pattern_allele(bias_rare=True)
            if random.random() < 0.5:
                child_pattern = DiploidTrait(mutant_allele, child_pattern.allele_b)
            else:
                child_pattern = DiploidTrait(child_pattern.allele_a, mutant_allele)
        else:
            mutant_allele = _random_eye_allele(bias_rare=True)
            if random.random() < 0.5:
                child_eye_color = DiploidTrait(mutant_allele, child_eye_color.allele_b)
            else:
                child_eye_color = DiploidTrait(child_eye_color.allele_a, mutant_allele)

    # Continuous traits — blending with mutation noise
    child_proportions = parent_a.proportions.blend_with(
        parent_b.proportions,
        mutation_chance=base_mutation_chance,
        mutation_range=0.15,
    )
    child_baselines = parent_a.chemistry_baselines.blend_with(
        parent_b.chemistry_baselines,
        mutation_chance=base_mutation_chance + 0.03,
        mutation_range=0.1,
    )
    child_attraction = parent_a.attraction.blend_with(parent_b.attraction)

    # Longevity blends
    child_longevity = (parent_a.longevity + parent_b.longevity) / 2.0
    child_longevity += random.gauss(0, 0.05)
    if random.random() < base_mutation_chance:
        child_longevity += random.uniform(-0.2, 0.2)
    child_longevity = max(0.5, min(2.0, child_longevity))

    # Size blends
    child_size = (parent_a.size + parent_b.size) / 2.0
    child_size += random.gauss(0, 0.05)
    child_size = max(0.6, min(1.4, child_size))

    # Species — for chimeras, randomly pick one parent's species
    # (or could be a new chimera type in the future)
    if parent_a.species_id == parent_b.species_id:
        child_species = parent_a.species_id
    else:
        child_species = random.choice([parent_a.species_id, parent_b.species_id])

    return Genome(
        body_color=child_body_color,
        pattern=child_pattern,
        eye_color=child_eye_color,
        proportions=child_proportions,
        chemistry_baselines=child_baselines,
        attraction=child_attraction,
        longevity=child_longevity,
        size=child_size,
        species_id=child_species,
        generation=max(parent_a.generation, parent_b.generation) + 1,
        parent_a_name=None,  # Set by the creature system when named
        parent_b_name=None,
    )


# =============================================================================
# Random generation helpers — for first-gen and wild creatures
# =============================================================================

def _random_color_allele(bias_rare: bool = False) -> ColorAllele:
    """Generate a random color allele with rarity weighting."""
    hue = random.choice(list(BaseHue))
    if bias_rare:
        weights = [0.2, 0.3, 0.3, 0.2]  # More even for mutations
    else:
        weights = [0.6, 0.2, 0.15, 0.05]  # Standard heavily weighted
    shade = random.choices(list(Shade), weights=weights, k=1)[0]
    return ColorAllele(hue=hue, shade=shade)


def _random_pattern_allele(bias_rare: bool = False) -> PatternAllele:
    """Generate a random pattern allele with rarity weighting."""
    if bias_rare:
        weights = [0.15, 0.15, 0.15, 0.15, 0.1, 0.1, 0.08, 0.06, 0.06]
    else:
        weights = [0.55, 0.1, 0.08, 0.05, 0.08, 0.06, 0.04, 0.02, 0.02]
    pattern = random.choices(list(PatternType), weights=weights, k=1)[0]
    return PatternAllele(pattern=pattern)


def _random_eye_allele(bias_rare: bool = False) -> EyeAllele:
    """Generate a random eye color allele with rarity weighting."""
    if bias_rare:
        weights = [0.2, 0.2, 0.2, 0.2, 0.12, 0.08]
    else:
        weights = [0.5, 0.15, 0.15, 0.12, 0.05, 0.03]
    color = random.choices(list(EyeColor), weights=weights, k=1)[0]
    return EyeAllele(color=color)


def _random_color_trait() -> DiploidTrait:
    """Generate a random diploid color trait."""
    return DiploidTrait(_random_color_allele(), _random_color_allele())


def _random_pattern_trait() -> DiploidTrait:
    """Generate a random diploid pattern trait."""
    return DiploidTrait(_random_pattern_allele(), _random_pattern_allele())


def _random_eye_trait() -> DiploidTrait:
    """Generate a random diploid eye color trait."""
    return DiploidTrait(_random_eye_allele(), _random_eye_allele())


def generate_genome(species_id: str = "corvid",
                    species_chemistry: Optional[Dict[str, float]] = None) -> Genome:
    """
    Generate a complete random genome for a new first-gen creature.
    Uses species-specific chemistry baselines if provided.
    """
    baselines = ChemistryBaselines()
    if species_chemistry:
        baselines.baselines.update(species_chemistry)

    return Genome(
        body_color=_random_color_trait(),
        pattern=_random_pattern_trait(),
        eye_color=_random_eye_trait(),
        proportions=BodyProportions(),
        chemistry_baselines=baselines,
        attraction=AttractionProfile(),
        longevity=random.uniform(0.8, 1.2),
        size=random.uniform(0.85, 1.15),
        species_id=species_id,
        generation=0,
    )


def generate_wild_genome(species_id: str = "corvid",
                         rare_boost: float = 0.0) -> Genome:
    """
    Generate a wild creature genome — slightly higher chance of
    carrying rare recessives (natural genetic diversity).
    """
    genome = generate_genome(species_id)

    # Wild creatures have a small chance of carrying hidden rares
    if random.random() < 0.15 + rare_boost:
        # Inject a rare recessive into one trait
        trait = random.choice(["body_color", "pattern", "eye_color"])
        if trait == "body_color":
            rare_allele = _random_color_allele(bias_rare=True)
            current = genome.body_color
            genome.body_color = DiploidTrait(current.allele_a, rare_allele)
        elif trait == "pattern":
            rare_allele = _random_pattern_allele(bias_rare=True)
            current = genome.pattern
            genome.pattern = DiploidTrait(current.allele_a, rare_allele)
        else:
            rare_allele = _random_eye_allele(bias_rare=True)
            current = genome.eye_color
            genome.eye_color = DiploidTrait(current.allele_a, rare_allele)

    return genome
