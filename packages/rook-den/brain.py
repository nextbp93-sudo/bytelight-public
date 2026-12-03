"""
Corvid Brain — Tiny Neural Network
Creatures-inspired decision system. Takes chemical state + stimulus,
outputs action probabilities. Learns through reward signals from
chemical state improvements.

Not deep learning. Not transformers. Just a small net that learns
what feels good and does more of it.
"""

import numpy as np
from typing import Dict, List, Tuple, Optional


# Actions the crow can take
ACTIONS = [
    "approach",   # move toward the interactor
    "explore",    # look around, investigate environment
    "collect",    # pick up something shiny/interesting
    "gift",       # bring a collected item to someone
    "preen",      # self-care, settling, contentment
    "sleep",      # rest, recover energy
    "caw",        # vocalize — demand attention, express feelings
    "ignore",     # deliberately not engaging (grudge, independence)
]

# Stimuli the crow can receive
STIMULI = [
    "feed",       # given food
    "play",       # playful engagement
    "talk",       # spoken to
    "pet",        # gentle touch
    "poke",       # disturbed/annoyed
    "tick",       # time passes, no interaction
]

# Chemical inputs to the brain
CHEM_INPUTS = [
    "glucose", "melatonin", "cortisol", "adrenaline",
    "dopamine", "oxytocin", "serotonin",
    "hunger", "boredom", "loneliness", "fatigue",
    "trust", "wariness", "curiosity_trait",
]

N_CHEM = len(CHEM_INPUTS)      # 14
N_STIM = len(STIMULI)           # 6
N_INPUT = N_CHEM + N_STIM       # 20
N_HIDDEN = 16
N_OUTPUT = len(ACTIONS)         # 8


class CrowBrain:
    """Tiny neural network for crow decision-making."""

    def __init__(self, learning_rate: float = 0.05):
        self.learning_rate = learning_rate

        # Initialize weights with small random values
        rng = np.random.default_rng(42)
        self.w1 = rng.normal(0, 0.3, (N_INPUT, N_HIDDEN))
        self.b1 = np.zeros(N_HIDDEN)
        self.w2 = rng.normal(0, 0.3, (N_HIDDEN, N_OUTPUT))
        self.b2 = np.zeros(N_OUTPUT)

        # Add some initial biases toward sensible behavior
        self._init_biases()

        # For learning: remember last decision context
        self._last_input: Optional[np.ndarray] = None
        self._last_hidden: Optional[np.ndarray] = None
        self._last_output: Optional[np.ndarray] = None
        self._last_action_idx: Optional[int] = None

    def _init_biases(self):
        """Give the crow some initial tendencies so it's not random on day one."""
        # Bias toward sleep when melatonin is high (index 1 in chems → sleep is action 5)
        # Bias toward approach when oxytocin is high (index 5 in chems → approach is action 0)
        # These will get overwritten by learning but give a sane starting point
        self.w2[:, ACTIONS.index("sleep")] += 0.1
        self.w2[:, ACTIONS.index("explore")] += 0.1
        self.w2[:, ACTIONS.index("caw")] += 0.05

    def decide(self, chem_state: Dict[str, float], stimulus: str,
               temperature: float = 0.5) -> Tuple[str, np.ndarray]:
        """
        Given current chemistry and stimulus, choose an action.
        Returns (action_name, action_probabilities).
        Temperature controls randomness (higher = more random).
        """
        # Build input vector
        inp = np.zeros(N_INPUT)

        # Chemical levels
        for i, name in enumerate(CHEM_INPUTS):
            inp[i] = chem_state.get(name, 0.0)

        # One-hot stimulus
        if stimulus in STIMULI:
            inp[N_CHEM + STIMULI.index(stimulus)] = 1.0

        # Forward pass
        hidden = np.tanh(inp @ self.w1 + self.b1)
        logits = hidden @ self.w2 + self.b2

        # Apply action masking based on state
        logits = self._apply_masks(logits, chem_state)

        # Softmax with temperature
        logits = logits / max(temperature, 0.1)
        exp_logits = np.exp(logits - np.max(logits))
        probs = exp_logits / exp_logits.sum()

        # Sample action
        action_idx = np.random.choice(len(ACTIONS), p=probs)

        # Remember for learning
        self._last_input = inp
        self._last_hidden = hidden
        self._last_output = probs
        self._last_action_idx = action_idx

        return ACTIONS[action_idx], probs

    def _apply_masks(self, logits: np.ndarray, chem_state: Dict[str, float]) -> np.ndarray:
        """Apply soft masks — make some actions more/less likely based on state."""
        logits = logits.copy()

        fatigue = chem_state.get("fatigue", 0)
        glucose = chem_state.get("glucose", 0)
        trust = chem_state.get("trust", 0)

        # Can't gift if nothing collected (handled externally, but bias against)
        # Very tired → bias toward sleep
        if fatigue > 0.7:
            logits[ACTIONS.index("sleep")] += 2.0
            logits[ACTIONS.index("explore")] -= 1.0

        # Very hungry → bias toward caw (demanding food)
        if chem_state.get("hunger", 0) > 0.7:
            logits[ACTIONS.index("caw")] += 1.5

        # Low trust → less likely to approach or gift
        if trust < 0.2:
            logits[ACTIONS.index("approach")] -= 0.5
            logits[ACTIONS.index("gift")] -= 1.0
            logits[ACTIONS.index("ignore")] += 0.5

        # High trust → more likely to approach and gift
        if trust > 0.6:
            logits[ACTIONS.index("approach")] += 0.5
            logits[ACTIONS.index("gift")] += 0.5

        return logits

    def learn(self, reward: float):
        """
        Simple reward-based learning. Positive reward strengthens the
        connections that led to the last action. Negative reward weakens them.

        This is a simplified REINFORCE-style update.
        """
        if self._last_input is None or self._last_action_idx is None:
            return

        # Compute gradient direction
        # We want to increase probability of the chosen action if reward > 0
        target = np.zeros(N_OUTPUT)
        target[self._last_action_idx] = 1.0
        output_error = (target - self._last_output) * reward

        # Backprop to hidden
        hidden_error = output_error @ self.w2.T * (1 - self._last_hidden ** 2)

        # Update weights
        lr = self.learning_rate * min(abs(reward), 1.0)
        self.w2 += lr * np.outer(self._last_hidden, output_error)
        self.b2 += lr * output_error
        self.w1 += lr * np.outer(self._last_input, hidden_error)
        self.b1 += lr * hidden_error

    def get_weights(self) -> Dict:
        """Serialize weights for saving."""
        return {
            "w1": self.w1.tolist(),
            "b1": self.b1.tolist(),
            "w2": self.w2.tolist(),
            "b2": self.b2.tolist(),
            "learning_rate": self.learning_rate,
        }

    def load_weights(self, data: Dict):
        """Restore weights from saved state."""
        self.w1 = np.array(data["w1"])
        self.b1 = np.array(data["b1"])
        self.w2 = np.array(data["w2"])
        self.b2 = np.array(data["b2"])
        if "learning_rate" in data:
            self.learning_rate = data["learning_rate"]
