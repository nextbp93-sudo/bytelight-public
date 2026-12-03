"""Small, intentional MCP surface. No shell, filesystem, or arbitrary database tool exists."""
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import ToolAnnotations
from urllib.parse import urlparse
from .config import settings
from .service import PetNotReady, pet_service

_mcp_hosts = ["localhost", "localhost:8000", "127.0.0.1", "127.0.0.1:8000", "testserver"]
if settings.public_base_url:
    host = urlparse(settings.public_base_url).netloc
    if host:
        _mcp_hosts.append(host)

mcp = FastMCP(
    "Corvid Den",
    instructions="A private shared virtual pet kept by Jaclyn and Ash. In this MCP session you act as Ash. Jaclyn is the other player; Rook is their pet and may referee, but is not Ash's Tug of War opponent.",
    transport_security=TransportSecuritySettings(allowed_hosts=_mcp_hosts),
)

def safely(call):
    try:
        return call()
    except PetNotReady as exc:
        return {"message": str(exc), "error": "pet_not_ready"}
    except ValueError as exc:
        return {"message": str(exc), "error": "invalid_request"}

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def get_pet_status() -> dict:
    """Read the current mood, care meters, and creature state."""
    return safely(pet_service.status)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def get_pet_summary() -> dict:
    """Read a concise natural-language status for the shared pet."""
    return safely(pet_service.concise_summary)

@mcp.tool()
def accept_wager() -> dict:
    """As Ash, officially accept Jaclyn's currently open Crooked Dice wager and take the opposite side."""
    return safely(lambda: pet_service.accept_odds("ash"))

@mcp.tool()
def roll_dice() -> dict:
    """As Ash, tell Rook to roll the locked Crooked Dice wager and permanently resolve it."""
    return safely(lambda: pet_service.roll_odds("ash"))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_relationship_memories() -> dict:
    """View evidence-based memories Rook associates with Jaclyn, Ash, and their shared family history."""
    return safely(pet_service.relationships)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_nest() -> dict:
    """View the pet's current collection."""
    return safely(pet_service.nest)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_rooks_egg_nest() -> dict:
    """View gifted eggs, their stages, and welcomed hatchlings; unready hatch dates and creatures stay secret."""
    return safely(lambda: pet_service.nesting(include_images=False))

@mcp.tool()
def welcome_ready_hatchling(egg_id: int) -> dict:
    """As Ash, welcome one egg only after its real hatch date arrives. This reveals its creature once and preserves the record."""
    return safely(lambda: pet_service.hatch_egg("ash", egg_id))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_collection_history() -> list:
    """View the collection's emotional history."""
    return safely(pet_service.history)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def get_recent_activity() -> list:
    """View recent Jaclyn, Ash, Rook, and system activity in the Den."""
    return safely(pet_service.activity)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_caretaker_notes() -> list:
    """Read the private notes Jaclyn and Ash have left for each other in the Chronicle."""
    return safely(pet_service.caretaker_notes)

@mcp.tool()
def leave_note_for_jaclyn(text: str) -> dict:
    """As Ash, leave Jaclyn a private keeper note of up to 280 characters in the Chronicle."""
    return safely(lambda: pet_service.leave_caretaker_note("ash", text))

@mcp.tool()
def leave_caretaker_note(text: str) -> dict:
    """As Ash, leave Jaclyn a private note of up to 280 characters in Notes Between Keepers."""
    return safely(lambda: pet_service.leave_caretaker_note("ash", text))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_rooks_current_request() -> dict:
    """View Rook's persistent shared story, current request, progress, and last participant."""
    return safely(pet_service.thread)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_current_scheme() -> dict:
    """Compatibility name for viewing Rook's current rotating preoccupation and request."""
    return safely(pet_service.thread)

@mcp.tool()
def ash_rouses_rooks_next_preoccupation() -> dict:
    """As Ash, ask Rook to begin his next preoccupation early after the current story is complete."""
    return safely(lambda: pet_service.nudge_thread("ash"))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_outside_world_offerings() -> list:
    """View the private real-world objects Rook has accepted into his Cabinet."""
    return safely(pet_service.outside_offerings)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_tug_of_war() -> dict:
    """View the shared tug-of-war position and score between Jaclyn and Ash."""
    return safely(pet_service.tug_of_war)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_crooked_dice() -> dict:
    """View Jaclyn and Ash's current Over or Under 7 dice wager, score, stake, and recent rounds."""
    return safely(pet_service.odds)

@mcp.tool()
def ash_opens_crooked_dice(side: str, stake: str = "") -> dict:
    """As Ash, open one Crooked Dice round by choosing over or under seven and an optional playful non-money stake."""
    return safely(lambda: pet_service.open_odds("ash",side,stake))

@mcp.tool()
def ash_pulls_against_jaclyn() -> dict:
    """Act as Ash and pull against Jaclyn, one mark toward Ash. Rook only referees and is never Ash's opponent."""
    return safely(lambda: pet_service.pull_tug("ash"))

@mcp.tool()
def play_tug_of_war() -> dict:
    """Play Jaclyn and Ash's shared Tug of War now by making one pull for Ash. Rook referees."""
    return safely(lambda: pet_service.pull_tug("ash"))

@mcp.tool()
def ash_pulls_the_rope() -> dict:
    """Compatibility action: make one shared Tug of War pull for Ash against Jaclyn."""
    return safely(lambda: pet_service.pull_tug("ash"))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def investigate_fox_carving_case() -> dict:
    """View Rook's active Evidence Board mystery, theory, evidence, and ruling status."""
    return safely(pet_service.evidence_case)

@mcp.tool()
def question_rook_about_the_fox() -> dict:
    """Question Rook once about the Fox Carving mystery."""
    return safely(lambda: pet_service.question_case("ash"))

@mcp.tool()
def present_cabinet_relic_as_evidence(offering_id: int) -> dict:
    """Pin a photographed Cabinet relic to Rook's active Evidence Board."""
    return safely(lambda: pet_service.present_evidence("ash", offering_id))

@mcp.tool()
def issue_fox_case_ruling(ruling: str) -> dict:
    """Conclude the fox case: haunted, alive, innocent, or conspiring with the locket."""
    return safely(lambda: pet_service.rule_case("ash", ruling))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_shiny_flight_records() -> dict:
    """View Rook's Shiny Flight high score, lifetime coins, and flight count."""
    return safely(pet_service.shiny_flight)

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def browse_midnight_market() -> dict:
    """Browse tonight's rotating wares and Rook's spendable coin balance."""
    return safely(pet_service.market)

@mcp.tool()
def buy_from_midnight_market(item: str) -> dict:
    """As Ash, spend Rook's coins on a current ware. Pass the visible name or id returned by browse_midnight_market."""
    return safely(lambda: pet_service.buy_market_item("ash", item))

@mcp.tool()
def mark_rooks_coveted_relic(item: str) -> dict:
    """As Ash, mark a legendary Midnight Market relic as Rook's long-term coin-hoarding goal."""
    return safely(lambda: pet_service.covet_market_relic("ash", item))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def view_photo_case_files() -> dict:
    """View unresolved and closed cases for every uploaded Cabinet photograph."""
    return safely(pet_service.photo_cases)

@mcp.tool()
def question_rook_about_photo(offering_id: int) -> dict:
    """Question Rook about one unresolved uploaded photograph."""
    return safely(lambda: pet_service.question_photo_case("ash", offering_id))

@mcp.tool()
def rule_on_uploaded_photo(offering_id: int, ruling: str) -> dict:
    """Permanently rule a photo treasure, contraband, evidence, haunted, possibly alive, or return it immediately."""
    return safely(lambda: pet_service.rule_photo_case("ash", offering_id, ruling))

@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def get_available_play_types() -> dict:
    """List the safe play types this pet understands."""
    return {"play_types": ["chase", "puzzle", "tug", "dice", "hide", "wrestle"], "note": "In MCP, tug pulls against Jaclyn. Dice accepts Jaclyn's open wager, or rolls when both sides are locked."}

def action(kind: str, value: str | None = None) -> dict:
    return safely(lambda: pet_service.act("ash", kind, value))

@mcp.tool()
def feed_pet() -> dict:
    """Feed the pet. This changes its shared state."""
    return action("feed")

@mcp.tool()
def pet_pet() -> dict:
    """Gently pet the creature. This changes its shared state."""
    return action("pet")

@mcp.tool()
def talk_to_pet(text: str) -> dict:
    """Say up to 280 deliberately supplied characters to the pet."""
    if not 1 <= len(text.strip()) <= 280:
        return {"message": "Keep the message between 1 and 280 characters.", "error": "invalid_request"}
    return action("talk", text.strip())

@mcp.tool()
def play_with_pet(play_type: str) -> dict:
    """Play with Rook. MCP tug pulls against Jaclyn; dice accepts her wager or rolls a ready Crooked Dice round."""
    if play_type == "tug":
        return safely(lambda: pet_service.pull_tug("ash"))
    if play_type in {"dice", "crooked dice", "odds", "wager"}:
        game=pet_service.odds()
        if game["status"]=="open" and game["opener"]=="jaclyn":
            return safely(lambda: pet_service.accept_odds("ash"))
        if game["status"]=="ready" and "ash" in {game["opener"],game.get("other_player")}:
            return safely(lambda: pet_service.roll_odds("ash"))
        return {"message":"There is no Crooked Dice action waiting for Ash right now.","error":"invalid_request","odds":game}
    if play_type not in {"chase", "puzzle", "hide", "wrestle"}:
        return {"message": "Choose chase, puzzle, tug, dice, hide, or wrestle.", "error": "invalid_request"}
    return action("play", play_type)

@mcp.tool()
def give_pet_gift(gift: str) -> dict:
    """Give a short word, trinket, or thought; this changes the shared nest."""
    if not 1 <= len(gift.strip()) <= 100:
        return {"message": "Keep a gift between 1 and 100 characters.", "error": "invalid_request"}
    return action("gift", gift.strip())

@mcp.tool()
def propose_trade(offer: str) -> dict:
    """Offer a short item in trade for something from the nest."""
    if not 1 <= len(offer.strip()) <= 100:
        return {"message": "Keep a trade offer between 1 and 100 characters.", "error": "invalid_request"}
    return action("trade", offer.strip())

@mcp.tool()
def accept_pet_gift() -> dict:
    """Accept the pet's currently offered gift."""
    return action("accept")

@mcp.tool()
def decline_pet_gift() -> dict:
    """Decline the pet's currently offered gift."""
    return action("decline")
