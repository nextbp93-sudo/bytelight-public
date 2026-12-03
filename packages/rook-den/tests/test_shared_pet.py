import asyncio
import base64
import hashlib
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlparse
import pytest
from fastapi.testclient import TestClient
from pwdlib import PasswordHash

from creatures import SPECIES_REGISTRY
from crow import Crow
from corvid_service.config import settings
from corvid_service.storage import Base, NestEgg, OAuthToken, Session, engine, init_db, utcnow
from corvid_service.service import pet_service
from corvid_service.voice import ACTION_LINES, OBJECT_LINES, PERSON_LINES, WEATHER_LINES, contextual_line

@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(engine); init_db(); yield; Base.metadata.drop_all(engine)

def test_service_worker_is_served_at_root_scope():
    client = TestClient(__import__("corvid_service.app", fromlist=["app"]).app)
    response = client.get("/sw.js")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/javascript")
    assert response.headers["cache-control"] == "no-cache"
    assert "showNotification" in response.text
    assert "caches.delete" in response.text and "corvid-v87" in response.text
    assert "skipWaiting" in response.text

def test_den_home_exposes_five_room_navigation():
    client = TestClient(__import__("corvid_service.app", fromlist=["app"]).app)
    response = client.get("/")
    assert response.status_code == 200
    assert 'id="monster-profiles"' not in response.text
    assert 'id="monster-creator"' not in response.text
    for room in ("perch", "schemes", "cabinet", "nest", "chronicle"):
        assert f'data-room-target="{room}"' in response.text
        assert f"openDenRoom('{room}')" in response.text
    assert 'aria-label="Rooms in Rook\'s Den"' in response.text
    assert 'href="/static/den.css?v=5"' in response.text
    assert "body::before" in response.text and "display: none !important" in response.text
    stylesheet = client.get("/static/den.css").text
    assert "[data-den-room][hidden]" in stylesheet
    assert "display: none !important" in stylesheet
    assert 'body[data-den-mood="clearflame"]:after' not in stylesheet
    assert "clearflame-motes" not in stylesheet
    assert '@import url("/static/den.css?v=5")' in client.get("/static/style.css").text
    assert "#rook-response" in stylesheet and "position: fixed" in stylesheet
    assert 'id="rook-video"' in response.text
    assert "petRook()" not in response.text
    assert "animateRook" not in client.get("/static/app.js").text
    app_js = client.get("/static/app.js").text
    assert 'activeProfile = "rook"' in app_js
    assert "openMonsterCreator" not in app_js
    assert "setInterval(refreshCrookedDice" not in app_js
    assert 'entry.action !== "lifecycle_tick"' in app_js
    assert "handleFlightPointer(event)" in response.text
    assert "canvas.onclick = flapShinyFlight" not in app_js
    assert "event.preventDefault()" in app_js
    assert 'addEventListener("touchstart", handleFlightTouch' in app_js
    assert "passive: false" in app_js
    assert "touch-action: none" in stylesheet
    assert 'body[data-den-mood="winter"]' in stylesheet
    assert "#e6dcc8" in stylesheet
    assert 'body[data-den-mood="clearflame"]' in stylesheet
    assert "#d7ad50" in stylesheet
    assert "function flightBackground()" in app_js
    assert all(group in response.text for group in ('data-scheme-target="preoccupation"','data-scheme-target="games"','data-scheme-target="cases"','data-scheme-target="flight"'))
    assert response.text.index('id="activity"') < response.text.index('id="notification-toggle"')
    assert 'id="activity-archive"' in response.text and 'id="market-goal"' in response.text
    assert 'id="keeper-notes-list"' in response.text and 'id="room-plaque"' in response.text
    assert "leaveCaretakerNote()" in response.text and "rookWhereabouts" in app_js
    assert "room-arriving" in stylesheet and "shelf-treasure" in stylesheet
    assert "rook-sway" not in stylesheet and "rook-hop" not in stylesheet
    assert 'id="nest-eggs"' in response.text and 'id="nest-photo"' in response.text
    assert 'body[data-den-room="nest"]' in stylesheet
    assert "function renderNesting(" in app_js
    assert 'width="160"' in response.text and 'height="148"' in response.text
    assert 'id="rook-image"' not in response.text
    assert "autoplay" in response.text and "playsinline" in response.text
    video = client.get("/static/rook-loop.mp4")
    assert video.status_code == 200
    assert len(video.content) > 1_000_000
    for wallpaper in ("perch", "schemes", "cabinet", "chronicle"):
        background = client.get(f"/static/roost-{wallpaper}.webp")
        assert background.status_code == 200
        assert background.headers["content-type"] == "image/webp"
        assert 50_000 < len(background.content) < 250_000

def test_every_species_loads_and_engine_roundtrips():
    for species_id in SPECIES_REGISTRY:
        pet=Crow(name="Bird", species_id=species_id)
        state=pet.to_state(); restored=Crow(); restored.load_state(state)
        assert restored.species_id == species_id
        assert restored.status()["name"] == "Bird"

def test_behavioral_text_uses_the_pet_name():
    rook=Crow(name="Rook", species_id="corvid")
    assert "Scrit" not in rook.status()["behavior"]
    assert "Rook" in rook.portrait()
    assert "Scrit" not in rook.interact("feed")["behavior"]

def test_shared_persistence_and_concurrent_actions():
    pet_service.setup("Scrit", "corvid")
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(lambda _: pet_service.act("mobile", "feed"), range(8)))
    assert pet_service.status()["total_interactions"] == 8
    assert len(pet_service.activity()) >= 9

def test_monster_profiles_keep_their_whole_lives_separate():
    pet_service.setup("Rook", "corvid")
    pet_service.act("jaclyn", "talk", "Rook's private brass button")
    pet_service.record_shiny_flight("jaclyn", 12, 3)
    meepers=pet_service.create_profile("Meepers", "cat", ["Jaclyn", "Em"])
    assert meepers["id"] == "meepers"
    with pet_service.use_profile("meepers"):
        pet_service.act("jaclyn", "talk", "Meepers' opal sparkler")
        assert pet_service.status()["name"] == "Meepers"
        assert pet_service.memories()["words"] == ["Meepers' opal sparkler"]
        assert pet_service.shiny_flight()["high_score"] == 0
        assert all("brass button" not in str(entry) for entry in pet_service.activity())
    assert pet_service.status()["name"] == "Rook"
    assert pet_service.memories()["words"] == ["Rook's private brass button"]
    assert pet_service.shiny_flight()["high_score"] == 12

def test_activity_keeps_meaningful_history_without_lifecycle_tick_noise():
    pet_service.setup("Rook", "corvid")
    pet_service.tick_due(force=True)
    pet_service.act("jaclyn", "talk", "Keep this in the Chronicle.")
    activity = pet_service.activity()
    assert any(entry["action"] == "talk" for entry in activity)
    assert all(entry["action"] != "lifecycle_tick" for entry in activity)

def test_caretaker_notes_are_shared_with_provenance_and_rook_marks():
    jaclyn=pet_service.leave_caretaker_note("jaclyn","Remember the blue ribbon for Rook.")
    ash=pet_service.leave_caretaker_note("ash","Already hidden beside the locket.")
    notes=pet_service.caretaker_notes()
    assert notes[0]["author"] == "ash" and notes[0]["recipient"] == "jaclyn"
    assert notes[1]["author"] == "jaclyn" and notes[1]["recipient"] == "ash"
    assert notes[0]["text"] == "Already hidden beside the locket."
    assert notes[0]["rook_mark"] in {"delivered","pinned","cabinet"}
    assert jaclyn["message"] and ash["message"]

def test_daily_ritual_is_a_valid_corvid_game():
    pet_service.setup("Rook", "corvid")
    ritual=pet_service.ritual()
    assert ritual["play_type"] in {"chase", "puzzle", "tug", "hide", "wrestle"}
    assert ritual["title"] and ritual["detail"] and ritual["button"]
    completed=pet_service.act("mobile","play",ritual["play_type"])
    assert completed["message"] and completed["pet"]["total_interactions"] == 1

def test_locket_note_belongs_to_the_pet():
    pet_service.setup("Rook", "corvid")
    note=pet_service.locket_note()
    assert note["from"] == "Rook" and note["text"]

def test_memories_are_curated_from_pet_life():
    pet_service.setup("Rook", "corvid")
    pet_service.act("mobile", "talk", "Keep this small bright thing.")
    pet_service.act("mobile", "play", "hide")
    memories=pet_service.memories()
    assert memories["words"] == ["Keep this small bright thing."]
    assert memories["favorite_game"] == "hide"
    assert memories["opinion"]
    assert memories["recent"]["label"] == "You played at secrets together."

def test_concise_summary_and_relationship_ledger_are_distinct():
    pet_service.setup("Rook","corvid")
    pet_service.act("jaclyn","talk","blue evidence")
    pet_service.act("ash","talk","keep the strange light")
    pet_service.act("ash","play","hide")
    compact=pet_service.concise_summary()
    assert "chemistry" not in compact and "strongest_need" in compact
    assert compact["current_request"]["title"] and compact["latest_meaningful_event"]["source"] == "ash"
    relationships=pet_service.relationships()
    assert relationships["jaclyn"]["words_kept"] == ["blue evidence"]
    assert relationships["ash"]["words_kept"] == ["keep the strange light"]
    assert relationships["ash"]["favorite_shared_game"] == "hide"
    assert relationships["family"]["shared_interactions"] >= 3
    assert "Scrit" not in str(pet_service.status())

def test_rook_voice_has_broad_authored_context():
    assert sum(len(lines) for lines in ACTION_LINES.values()) >= 40
    jaclyn=contextual_line("feed","jaclyn","content","seasonal",3,[],[])
    weather=contextual_line("feed","jaclyn","content","rain",5,[],[])
    owned=contextual_line("feed","jaclyn","content","seasonal",7,["crooked_key"],[])
    assert jaclyn in PERSON_LINES["jaclyn"] and jaclyn not in PERSON_LINES["ash"]
    assert weather in WEATHER_LINES["rain"]
    assert owned == OBJECT_LINES["crooked_key"]

def test_persistent_rook_request_advances_from_real_actions():
    pet_service.setup("Rook","corvid")
    assert pet_service.thread()["stage"] == 0
    first=pet_service.act("jaclyn","talk","umbra")
    assert pet_service.thread()["stage"] == 1 and "investigation" in first["message"]
    pet_service.act("ash","play","hide")
    assert pet_service.thread()["stage"] == 2
    image="data:image/webp;base64,UklGRg=="
    result=pet_service.add_outside_offering("jaclyn","Blue button","Found outside.",image)
    thread=pet_service.thread()
    assert thread["completed"] is True and thread["updated_by"] == "jaclyn"
    assert "Button Was Under Rook" in result["message"]
    assert 3 <= thread["wait_days"] <= 5 and len(thread["history"]) == 1
    next_thread=pet_service.nudge_thread("ash")["thread"]
    assert next_thread["id"] == "essential_spoon" and next_thread["stage"] == 0
    pet_service.act("ash","feed")
    pet_service.act("jaclyn","talk","spoon")
    pet_service.act("ash","play","puzzle")
    assert pet_service.thread()["completed"] is True
    assert len(pet_service.thread()["history"]) == 2

def test_private_outside_offering_is_judged_and_persisted():
    image = "data:image/webp;base64,UklGRg=="
    result = pet_service.add_outside_offering("mobile", "Blue button", "Found by the door.", image)
    assert result["offering"]["rook_name"]
    saved = pet_service.outside_offerings()
    assert saved[0]["name"] == "Blue button"
    assert saved[0]["image_data"] == image
    jpeg = "data:image/jpeg;base64,/9j/AA=="
    assert pet_service.add_outside_offering("mobile", "Coin", "", jpeg)["offering"]["name"] == "Coin"
    with pytest.raises(ValueError):
        pet_service.add_outside_offering("mobile", "Bad", "", "data:image/png;base64,no")

def test_shared_tug_of_war_records_pulls_and_victory():
    assert pet_service.tug_of_war()["position"] == 0
    assert pet_service.pull_tug("jaclyn")["tug"]["position"] == -1
    result = None
    for _ in range(4): result = pet_service.pull_tug("jaclyn")
    assert result["winner"] == "jaclyn"
    assert result["tug"]["jaclyn_wins"] == 1
    assert result["tug"]["position"] == 0

def test_mcp_tug_compatibility_action_pulls_for_ash():
    from corvid_service.mcp_server import play_tug_of_war, play_with_pet
    result=play_tug_of_war()
    assert result["tug"]["position"] == 1
    assert "Ash pulls" in result["message"]
    cached_route=play_with_pet("tug")
    assert cached_route["tug"]["position"] == 2
    assert "Ash pulls" in cached_route["message"]

def test_crooked_dice_locks_players_roll_and_history(monkeypatch):
    opened=pet_service.open_odds("jaclyn","over","winner chooses the weather")
    assert opened["odds"]["status"] == "open" and opened["odds"]["opener_side"] == "over"
    with pytest.raises(ValueError):
        pet_service.accept_odds("jaclyn")
    accepted=pet_service.accept_odds("ash")
    assert accepted["odds"]["status"] == "ready"
    rolls=iter([5,1])
    monkeypatch.setattr("corvid_service.service.secrets.randbelow",lambda _: next(rolls))
    result=pet_service.roll_odds("ash")
    assert result["odds"]["dice"] == [6,2] and result["odds"]["total"] == 8
    assert result["odds"]["winner"] == "jaclyn" and result["odds"]["jaclyn_wins"] == 1
    assert result["odds"]["history"][0]["stake"] == "winner chooses the weather"
    next_round=pet_service.open_odds("ash","under")
    assert next_round["odds"]["round"] == 2

def test_cached_mcp_play_tool_accepts_and_rolls_dice(monkeypatch):
    from corvid_service.mcp_server import play_with_pet
    pet_service.open_odds("jaclyn","over","pride")
    accepted=play_with_pet("dice")
    assert accepted["odds"]["status"] == "ready"
    rolls=iter([2,2])
    monkeypatch.setattr("corvid_service.service.secrets.randbelow",lambda _: next(rolls))
    rolled=play_with_pet("dice")
    assert rolled["odds"]["status"] == "resolved"
    assert rolled["odds"]["dice"] == [3,3] and rolled["odds"]["winner"] == "ash"

def test_exact_mcp_wager_actions_accept_and_roll(monkeypatch):
    from corvid_service.mcp_server import accept_wager, roll_dice
    pet_service.open_odds("jaclyn","over","pride")
    assert accept_wager()["odds"]["status"] == "ready"
    rolls=iter([3,3])
    monkeypatch.setattr("corvid_service.service.secrets.randbelow",lambda _: next(rolls))
    result=roll_dice()
    assert result["odds"]["total"] == 8 and result["odds"]["winner"] == "jaclyn"

def test_fox_case_uses_cabinet_evidence_and_records_ruling():
    image = "data:image/webp;base64,UklGRg=="
    offering = pet_service.add_outside_offering("mobile", "Odd key", "Cold to touch.", image)["offering"]
    assert pet_service.evidence_case()["ready_to_rule"] is False
    pet_service.present_evidence("mobile", offering["id"])
    questioned = pet_service.question_case("chatgpt")["case"]
    assert questioned["ready_to_rule"] is True
    ruled = pet_service.rule_case("mobile", "haunted")["case"]
    assert ruled["status"] == "closed"
    assert ruled["ruling"] == "haunted"

def test_shiny_flight_records_high_score_and_coin_bank():
    first=pet_service.record_shiny_flight("mobile",3,2)
    second=pet_service.record_shiny_flight("mobile",1,4)
    assert first["new_best"] is True
    assert second["high_score"] == 3
    assert second["lifetime_coins"] == 6
    assert second["flights"] == 2

def test_midnight_market_spends_flight_coins_once():
    pet_service.record_shiny_flight("mobile",5,20)
    market=pet_service.market(); item=market["wares"][0]
    bought=pet_service.buy_market_item("mobile",item["id"])["market"]
    assert bought["coin_balance"] == 20-item["price"]
    assert pet_service.shiny_flight()["coin_balance"] == 20-item["price"]
    assert item["id"] in bought["purchases"]
    assert bought["owned"][0]["name"]
    assert item["id"] not in {ware["id"] for ware in bought["wares"]}
    assert len(bought["wares"]) == 3
    with pytest.raises(ValueError): pet_service.buy_market_item("mobile",item["id"])

def test_midnight_market_accepts_visible_ware_name():
    pet_service.record_shiny_flight("mobile",5,20)
    item=pet_service.market()["wares"][0]
    bought=pet_service.buy_market_item("ash",item["name"])["market"]
    assert item["id"] in bought["purchases"]

def test_midnight_market_rotates_nightly_across_expanded_stock():
    first={item["id"] for item in pet_service._market_stock(date(2026,7,13),[])}
    second={item["id"] for item in pet_service._market_stock(date(2026,7,14),[])}
    assert len(first) == len(second) == 3
    assert first != second

def test_midnight_market_offers_a_weekly_high_value_relic():
    pet_service.record_shiny_flight("mobile",5,500)
    market=pet_service.market(); relic=market["rare_ware"]
    assert relic["price"] >= 100
    assert relic["affordable"] is True or relic["price"] > 500
    for _ in range(5):
        pet_service.record_shiny_flight("mobile",5,500)
    bought=pet_service.buy_market_item("mobile",relic["id"])["market"]
    assert relic["id"] in bought["purchases"]
    owned=next(item for item in bought["owned"] if item["id"] == relic["id"])
    assert owned["purchase"]["purchased_by"] == "mobile"
    assert owned["purchase"]["price"] == relic["price"]
    assert owned["rook_opinion"]
    assert bought["rare_ware"] is None or bought["rare_ware"]["id"] != relic["id"]

def test_coveted_relic_tracks_persistent_coin_progress():
    relic=pet_service.market()["rare_ware"]
    coveted=pet_service.covet_market_relic("jaclyn",relic["name"])["market"]
    assert coveted["coveted_relic"]["id"] == relic["id"]
    assert coveted["rare_ware"]["coveted"] is True
    assert coveted["coveted_relic"]["percent"] == 0
    pet_service.record_shiny_flight("jaclyn",4,50)
    progressed=pet_service.market()["coveted_relic"]
    assert progressed["coins"] == 50 and progressed["percent"] > 0

def test_each_uploaded_photo_gets_its_own_case_and_ruling():
    image="data:image/webp;base64,UklGRg=="
    first=pet_service.add_outside_offering("mobile","Odd stone","",image)["offering"]
    second=pet_service.add_outside_offering("mobile","Blue thread","",image)["offering"]
    assert len(pet_service.photo_cases()["unresolved"]) == 2
    pet_service.question_photo_case("mobile",first["id"])
    ruled=pet_service.rule_photo_case("mobile",first["id"],"haunted")["cases"]
    assert len(ruled["closed"]) == 1 and ruled["closed"][0]["ruling"] == "haunted"
    assert ruled["unresolved"][0]["offering_id"] == second["id"]

def test_den_weather_is_shared_and_persisted():
    pet_service.setup("Rook", "corvid")
    assert pet_service.set_den_mood("ember")["den_mood"] == "ember"
    assert pet_service.status()["den_mood"] == "ember"

def test_push_subscription_can_be_saved_and_removed():
    subscription={"endpoint":"https://push.example.test/rook","keys":{"p256dh":"public-encryption-key","auth":"auth-secret"}}
    assert pet_service.save_push_subscription(subscription)["ok"]
    assert pet_service.remove_push_subscription(subscription["endpoint"])["ok"]

def test_push_delivery_check_reports_missing_configuration(monkeypatch):
    monkeypatch.setattr(settings,"vapid_public_key","")
    monkeypatch.setattr(settings,"vapid_private_key","")
    result=pet_service.test_push()
    assert result["configured"] is False and "not configured" in result["message"]

def test_migration_and_single_lifecycle_tick(tmp_path):
    original=Crow(name="Old", species_id="fox"); original.interact("feed"); original.save()
    json_path=Path(original.state_dir)/"crow.json"
    pet_service.migrate_json(json_path)
    assert pet_service.status()["name"] == "Old"
    first=pet_service.tick_due(force=True); second=pet_service.tick_due()
    assert first["ticks"] == 1 and second["ticks"] == 0

def test_extended_absence_stays_dramatic_but_recoverable():
    rook=Crow(name="Rook", species_id="corvid")
    rook.biochem.chemicals["trust"].level=0.392
    rook.biochem.chemicals["serotonin"].level=0.88
    rook.last_interaction_time-=60*60*24*30

    rook.tick(2_000)
    drives=rook.biochem.get_drive_state()

    assert drives["hunger"] <= 0.68
    assert drives["boredom"] <= 0.72
    assert drives["loneliness"] <= 0.72
    assert drives["fatigue"] <= 0.65
    assert drives["stress"] <= 0.55
    assert drives["wariness"] <= 0.62
    assert drives["happiness"] >= 0.30
    assert drives["trust"] >= 0.392

    rook.interact("feed")
    rook.interact("talk")
    rook.interact("pet")
    rook.interact("pet")
    recovered=rook.biochem.get_drive_state()

    assert recovered["hunger"] < 0.4
    assert recovered["loneliness"] < 0.4
    assert recovered["happiness"] > 0.5

def test_passive_welfare_limits_do_not_invent_trust():
    rook=Crow(name="Rook", species_id="corvid")
    rook.biochem.chemicals["trust"].level=0.04

    rook.tick(500)

    assert rook.biochem.chemicals["trust"].level == 0.04

def egg_photo():
    return "data:image/webp;base64," + base64.b64encode((Path(__file__).parent.parent / "web" / "roost-perch.webp").read_bytes()).decode()

def test_gifted_egg_hatches_once_on_its_due_date_without_preview_spoilers():
    pet_service.setup("Rook", "corvid")
    placed=pet_service.place_egg("jaclyn", "My friend", "A rainbow shell", egg_photo())
    egg_id=placed["egg"]["id"]
    assert placed["egg"]["creature"] is None
    assert placed["egg"]["stage"] == "warming"
    assert placed["egg"]["hatch_at"] is None
    with Session() as s:
        planned=s.get(NestEgg,egg_id)
        assert 5 <= (planned.hatch_at - planned.placed_at).days <= 13
    assert "image_data" not in pet_service.nesting(include_images=False)["eggs"][0]
    with pytest.raises(ValueError, match="still warm"):
        pet_service.hatch_egg("jaclyn",egg_id)
    with Session() as s:
        egg=s.get(NestEgg,egg_id)
        egg.hatch_at=utcnow()-timedelta(seconds=1)
        s.commit()
    assert pet_service.nesting()["eggs"][0]["stage"] == "ready"
    hatched=pet_service.hatch_egg("ash",egg_id)
    assert hatched["egg"]["creature"]["name"]
    assert hatched["egg"]["stage"] == "hatched"
    assert "image_data" not in hatched["egg"]
    again=pet_service.hatch_egg("ash",egg_id)
    assert again["egg"]["hatched_at"] == hatched["egg"]["hatched_at"]
    assert pet_service.nesting()["active_count"] == 0
    assert any(item["action"] == "egg_hatched" for item in pet_service.activity())

def test_nest_limits_and_image_validation():
    pet_service.setup("Rook", "corvid")
    with pytest.raises(ValueError, match="WebP or JPEG"):
        pet_service.place_egg("jaclyn","A friend","","data:image/svg+xml;base64,PHN2Zz4=")
    for number in range(3):
        pet_service.place_egg("jaclyn",f"Friend {number}","",egg_photo())
    with pytest.raises(ValueError, match="three eggs"):
        pet_service.place_egg("jaclyn","Fourth friend","",egg_photo())

def test_nest_api_requires_private_session_and_csrf():
    settings.owner_password=PasswordHash.recommended().hash("a private test passphrase")
    settings.session_secret="testing-only-secret"
    from corvid_service.app import app
    client=TestClient(app)
    assert client.get("/api/nesting").status_code == 401
    client.post("/api/session/login",json={"password":"a private test passphrase"})
    headers={"X-CSRF-Token":client.cookies.get("corvid_csrf")}
    assert client.post("/api/setup",json={"name":"Rook","species_id":"corvid"},headers=headers).status_code == 200
    assert client.post("/api/nesting",json={"gift_from":"Friend","image_data":egg_photo()}).status_code == 403
    assert client.post("/api/nesting",json={"gift_from":"Friend","image_data":egg_photo()},headers=headers).status_code == 200
    assert len(client.get("/api/nesting").json()["eggs"]) == 1

def test_api_auth_and_mobile_changes_are_shared():
    settings.owner_password=PasswordHash.recommended().hash("a private test passphrase")
    settings.session_secret="testing-only-secret"
    from corvid_service.app import app
    client=TestClient(app)
    assert client.get("/api/status").status_code == 401
    login=client.post("/api/session/login",json={"password":"a private test passphrase"})
    assert any("Max-Age=31536000" in value for value in login.headers.get_list("set-cookie"))
    csrf=login.json()["csrf_token"]
    headers={"X-CSRF-Token":csrf}
    assert client.post("/api/setup",json={"name":"Miri","species_id":"corvid"},headers=headers).status_code == 200
    before=client.get("/api/status").json()["total_interactions"]
    assert client.post("/api/actions/feed",headers=headers).status_code == 200
    assert pet_service.status()["total_interactions"] == before+1

def test_den_frames_only_the_configured_house():
    from corvid_service.app import app
    previous = settings.frame_ancestors
    try:
        settings.frame_ancestors = ""
        denied = TestClient(app).get("/health")
        assert denied.headers["x-frame-options"] == "DENY"
        assert "content-security-policy" not in denied.headers

        settings.frame_ancestors = "https://bytelight.example"
        allowed = TestClient(app).get("/health")
        assert "x-frame-options" not in allowed.headers
        assert allowed.headers["content-security-policy"] == "frame-ancestors https://bytelight.example"
    finally:
        settings.frame_ancestors = previous

def test_mcp_tools_list_and_change_shared_state():
    pet_service.setup("MCP", "corvid")
    from corvid_service.mcp_server import mcp
    tools=asyncio.run(mcp.list_tools())
    assert {"get_pet_status","feed_pet","talk_to_pet","view_caretaker_notes","leave_note_for_jaclyn","leave_caretaker_note","view_rooks_egg_nest","welcome_ready_hatchling"}.issubset({t.name for t in tools})
    result=asyncio.run(mcp.call_tool("feed_pet",{}))
    assert result
    assert pet_service.status()["total_interactions"] == 1
    asyncio.run(mcp.call_tool("leave_caretaker_note",{"text":"Meet me by the Chronicle Desk."}))
    assert pet_service.caretaker_notes()[0]["author"] == "ash"

def test_oauth_pkce_token_can_initialize_private_mcp():
    settings.owner_password=PasswordHash.recommended().hash("a private test passphrase")
    settings.session_secret="testing-only-secret-that-is-long-enough"
    from corvid_service.app import app
    verifier="local-test-verifier-with-more-than-forty-three-characters"
    challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    with TestClient(app,base_url="http://127.0.0.1:8000") as client:
        registration=client.post("/oauth/register",json={"redirect_uris":["https://example.test/callback"],"scope":"mcp"})
        client_id=registration.json()["client_id"]
        allowed=client.post("/oauth/authorize",data={"client_id":client_id,"redirect_uri":"https://example.test/callback","response_type":"code","code_challenge":challenge,"code_challenge_method":"S256","state":"return-here","scope":"mcp","password":"a private test passphrase"},follow_redirects=False)
        code=parse_qs(urlparse(allowed.headers["location"]).query)["code"][0]
        issued=client.post("/oauth/token",data={"grant_type":"authorization_code","client_id":client_id,"redirect_uri":"https://example.test/callback","code":code,"code_verifier":verifier})
        token_body=issued.json(); access=token_body["access_token"]
        assert token_body["expires_in"] == 86400
        initialized=client.post("/mcp",headers={"authorization":"Bearer "+access,"accept":"application/json, text/event-stream"},json={"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test","version":"1"}}})
        assert initialized.status_code == 200

        session=Session(); refresh_record=session.query(OAuthToken).filter(OAuthToken.token_type=="refresh",OAuthToken.revoked.is_(False)).one()
        refresh_record.expires_at=utcnow()-timedelta(days=1); session.commit(); session.close()
        from corvid_service.oauth import extend_refresh_tokens
        extend_refresh_tokens()
        renewed=client.post("/oauth/token",data={"grant_type":"refresh_token","client_id":client_id,"refresh_token":token_body["refresh_token"]})
        assert renewed.status_code == 200 and renewed.json()["expires_in"] == 86400

def test_keeper_can_upload_and_clear_the_pets_own_look():
    settings.owner_password=PasswordHash.recommended().hash("a private test passphrase")
    settings.session_secret="testing-only-secret"
    from corvid_service.app import app
    client=TestClient(app)
    assert client.get("/api/appearance").status_code == 401
    login=client.post("/api/session/login",json={"password":"a private test passphrase"})
    headers={"X-CSRF-Token":login.json()["csrf_token"]}
    assert client.get("/api/appearance").json() == {"face":None,"idle":None,"call":None,"wallpaper":None}
    png=b"\x89PNG\r\n\x1a\n"+b"\x00"*64
    # CSRF and type checks
    assert client.put("/api/appearance/face",content=png,headers={"Content-Type":"image/png"}).status_code == 403
    assert client.put("/api/appearance/face",content=png,headers={**headers,"Content-Type":"text/html"}).status_code == 415
    assert client.put("/api/appearance/idle",content=png,headers={**headers,"Content-Type":"image/png"}).status_code == 415
    assert client.put("/api/appearance/nope",content=png,headers={**headers,"Content-Type":"image/png"}).status_code == 404
    # Upload, read back byte-for-byte, replace, clear
    saved=client.put("/api/appearance/face",content=png,headers={**headers,"Content-Type":"image/png"})
    assert saved.status_code == 200 and saved.json()["face"]["mime"] == "image/png"
    served=client.get(saved.json()["face"]["url"])
    assert served.status_code == 200 and served.content == png and served.headers["content-type"] == "image/png"
    mp4=b"\x00\x00\x00\x18ftypmp42"+b"\x00"*32
    assert client.put("/api/appearance/idle",content=mp4,headers={**headers,"Content-Type":"video/mp4"}).json()["idle"]["size"] == len(mp4)
    assert client.delete("/api/appearance/face",headers=headers).json()["face"] is None
    assert client.get("/api/appearance/face").status_code == 404
    assert client.get("/api/appearance").json()["idle"] is not None

def test_profile_api_switches_state_theme_and_media_without_leaking():
    settings.owner_password=PasswordHash.recommended().hash("a private test passphrase")
    settings.session_secret="testing-only-secret"
    from corvid_service.app import app
    client=TestClient(app)
    login=client.post("/api/session/login",json={"password":"a private test passphrase"})
    write={"X-CSRF-Token":login.json()["csrf_token"]}
    assert client.post("/api/setup",json={"name":"Rook","species_id":"corvid"},headers=write).status_code == 200
    made=client.post("/api/profiles",json={"name":"Meepers","species_id":"cat","keeper_names":["Jaclyn","Em"]},headers=write)
    assert made.status_code == 200 and made.json()["id"] == "meepers"
    assert made.json()["theme"]["effect"] == "opal"
    assert made.json()["theme"]["space_name"] == "Opal Grotto"
    meepers={**write,"X-Pet-Profile":"meepers"}
    themed=client.put("/api/profile",json={"name":"Meepers","keeper_names":["Jaclyn","Em"],"theme":{"ink":"#20152f","paper":"#fff1fb","accent":"#ff65cf","secondary":"#9f77ff","glow":"#b9ff74"}},headers=meepers)
    assert themed.status_code == 200 and themed.json()["theme"]["accent"] == "#ff65cf"
    png=b"\x89PNG\r\n\x1a\n"+b"meepers"*10
    uploaded=client.put("/api/appearance/face",content=png,headers={**meepers,"Content-Type":"image/png"})
    assert uploaded.status_code == 200
    assert client.put("/api/appearance/wallpaper",content=png,headers={**meepers,"Content-Type":"image/png"}).status_code == 200
    assert client.get("/api/appearance",headers={"X-Pet-Profile":"rook"}).json()["face"] is None
    assert client.get("/api/appearance",headers={"X-Pet-Profile":"meepers"}).json()["face"] is not None
    assert client.get("/api/appearance",headers={"X-Pet-Profile":"meepers"}).json()["wallpaper"] is not None
    assert client.get("/api/bootstrap",headers={"X-Pet-Profile":"meepers"}).json()["pet"]["name"] == "Meepers"
    assert client.get("/api/bootstrap",headers={"X-Pet-Profile":"rook"}).json()["pet"]["name"] == "Rook"

def test_custom_monster_keeps_its_real_species_temperament_and_face():
    settings.owner_password=PasswordHash.recommended().hash("a private test passphrase")
    settings.session_secret="testing-only-secret"
    from corvid_service.app import app
    client=TestClient(app)
    login=client.post("/api/session/login",json={"password":"a private test passphrase"})
    write={"X-CSRF-Token":login.json()["csrf_token"]}
    assert client.post("/api/setup",json={"name":"Rook","species_id":"corvid"},headers=write).status_code == 200

    rejected=client.post("/api/profiles",json={"name":"Fake","species_id":"custom_monster","temperament":"secretly-a-cat"},headers=write)
    assert rejected.status_code == 422

    made=client.post("/api/profiles",json={"name":"Meepers","species_id":"custom_monster","keeper_names":["Jaclyn","Em"],"temperament":"wild"},headers=write)
    assert made.status_code == 200
    assert made.json()["pet"]["species_id"] == "custom_monster"
    assert made.json()["theme"]["temperament"] == "wild"
    assert made.json()["pet"]["chemistry"]["adrenaline"] == pytest.approx(.35)

    meepers={**write,"X-Pet-Profile":"meepers"}
    png=b"\x89PNG\r\n\x1a\n"+b"real-monster-face"*8
    assert client.put("/api/appearance/face",content=png,headers={**meepers,"Content-Type":"image/png"}).status_code == 200
    updated=client.put("/api/profile",json={"name":"Meepers","keeper_names":["Jaclyn","Em"],"theme":{"ink":"#281b38"}},headers=meepers)
    assert updated.json()["theme"]["temperament"] == "wild"
    assert client.get("/api/appearance/face",headers={"X-Pet-Profile":"meepers"}).content == png
