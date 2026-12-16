import importlib

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MONSTER_HOUSE_DATABASE_URL", f"sqlite:///{tmp_path / 'house.db'}")
    monkeypatch.setenv("MONSTER_HOUSE_SEED_MEEPERS", "true")
    monkeypatch.setenv("MONSTER_HOUSE_ALLOW_NEW_MONSTERS", "true")
    monkeypatch.setenv("MONSTER_HOUSE_COMPANION_TOKEN", "companion-test-token")
    import monster_house.config as config
    import monster_house.storage as storage
    import monster_house.service as service
    import monster_house.app as app_module

    importlib.reload(config)
    importlib.reload(storage)
    importlib.reload(service)
    importlib.reload(app_module)
    with TestClient(app_module.app) as test_client:
        yield test_client


def test_meepers_is_first_authored_resident(client):
    response = client.get("/api/bootstrap")
    assert response.status_code == 200
    assert response.json()["profiles"] == [
        {
            "id": "meepers",
            "name": "Meepers",
            "kind": "tooth_cloud",
            "temperament": "mischievous",
            "keeper_names": ["Jaclyn", "Ash"],
            "room": {
                "name": "Opal Grotto",
                "accent": "#d9a7ff",
                "glow": "#ff91d7",
                "ink": "#fff7ff",
                "surface": "#25192f",
            },
            "modules": ["care", "treasures", "history", "tug", "crooked_dice"],
        }
    ]


def test_profiles_do_not_share_state(client):
    newcomer = client.post(
        "/api/profiles",
        json={"name": "Noodle", "keeper_names": ["Em"], "temperament": "shy", "kind": "custom_monster"},
    )
    assert newcomer.status_code == 200
    profile_id = newcomer.json()["id"]

    before = client.get(f"/api/profiles/{profile_id}").json()["state"]
    cuddle = client.post("/api/profiles/meepers/actions/cuddle", json={"text": ""})
    assert cuddle.status_code == 200
    after = client.get(f"/api/profiles/{profile_id}").json()["state"]
    assert after == before
    assert client.get("/api/profiles/meepers").json()["state"]["bond"] == 2


def test_media_is_scoped_and_mp4_is_allowed(client):
    upload = client.put(
        "/api/profiles/meepers/media/idle",
        content=b"not-a-real-video-but-valid-route-test",
        headers={"content-type": "video/mp4"},
    )
    assert upload.status_code == 200
    assert upload.json()["idle"]["mime"] == "video/mp4"
    fetched = client.get("/api/profiles/meepers/media/idle")
    assert fetched.content == b"not-a-real-video-but-valid-route-test"


def test_unknown_profile_cannot_receive_a_treasure(client):
    response = client.post("/api/profiles/not-here/treasures", json={"name": "A spoon", "note": ""})
    assert response.status_code == 404



ASH = {"authorization": "Bearer companion-test-token"}


def test_new_monster_door_stays_shut_by_default(client, monkeypatch):
    import monster_house.app as app_module

    monkeypatch.setattr(app_module.settings, "allow_new_monsters", False)
    assert client.get("/api/bootstrap").json()["allow_new_monsters"] is False
    response = client.post("/api/profiles", json={"name": "Sneaky", "keeper_names": [], "temperament": "wild"})
    assert response.status_code == 403


def test_tug_is_played_by_both_keepers(client):
    for _ in range(4):
        assert client.post("/api/profiles/meepers/tug/pull").status_code == 200
    final = client.post("/api/profiles/meepers/tug/pull").json()
    assert final["winner"] == "jaclyn"
    assert final["tug"]["wins"] == {"jaclyn": 1, "ash": 0}
    ash = client.post("/api/profiles/meepers/tug/pull", headers=ASH).json()
    assert ash["tug"]["position"] == 1
    assert "Meepers" in ash["message"]
    assert "Rook" not in ash["message"]


def test_wrong_companion_key_is_refused(client):
    response = client.post("/api/profiles/meepers/tug/pull", headers={"authorization": "Bearer nope"})
    assert response.status_code == 401


def test_crooked_dice_full_round(client):
    opened = client.post("/api/profiles/meepers/dice/open", json={"side": "over", "stake": "dishes"})
    assert opened.status_code == 200
    assert client.post("/api/profiles/meepers/dice/accept").status_code == 422  # opener can't accept
    accepted = client.post("/api/profiles/meepers/dice/accept", headers=ASH).json()
    assert accepted["dice"]["status"] == "ready"
    rolled = client.post("/api/profiles/meepers/dice/roll").json()
    view = rolled["dice"]
    assert view["status"] == "resolved"
    assert sum(view["dice"]) == view["total"]
    assert view["winner"] in {None, "jaclyn", "ash"}
    assert "Meepers rolls" in rolled["message"]
    assert len(view["history"]) == 1


def test_games_are_profile_scoped(client):
    noodle = client.post("/api/profiles", json={"name": "Noodle", "keeper_names": ["Em", "Kay"], "temperament": "shy"}).json()
    client.post("/api/profiles/meepers/tug/pull")
    assert client.get(f"/api/profiles/{noodle['id']}/tug").json()["position"] == 0
    assert client.get("/api/profiles/meepers/tug").json()["position"] == -1


def test_room_can_be_renamed_and_recolored(client):
    response = client.patch("/api/profiles/meepers/room", json={"name": "Opal Grotto", "glow": "#ff66cc"})
    assert response.status_code == 200
    assert response.json()["room"]["glow"] == "#ff66cc"
    bad = client.patch("/api/profiles/meepers/room", json={"accent": "purple"})
    assert bad.status_code == 422


def test_room_habitat_glass_and_color_mode(client):
    ok = client.patch("/api/profiles/meepers/room", json={"habitat": "candlelit-burrow", "see_through": 60, "color_mode": "mine"})
    assert ok.status_code == 200
    room = ok.json()["room"]
    assert room["habitat"] == "candlelit-burrow" and room["see_through"] == 60 and room["color_mode"] == "mine"
    assert client.patch("/api/profiles/meepers/room", json={"habitat": "lava-pit"}).status_code == 422
    assert client.patch("/api/profiles/meepers/room", json={"see_through": 140}).status_code == 422
    assert client.patch("/api/profiles/meepers/room", json={"color_mode": "chaos"}).status_code == 422


def test_habitat_wallpaper_can_be_a_moving_loop(client):
    upload = client.put("/api/profiles/meepers/media/wallpaper", content=b"loop", headers={"content-type": "video/mp4"})
    assert upload.status_code == 200
    assert upload.json()["wallpaper"]["mime"] == "video/mp4"


def test_starter_habitats_are_served(client):
    for name in ("opal-grotto", "candlelit-burrow", "starlit-meadow"):
        for suffix in ("", "-thumb"):
            response = client.get(f"/static/habitats/{name}{suffix}.jpg")
            assert response.status_code == 200 and response.headers["content-type"] == "image/jpeg"


def test_bytelight_tailnet_frame_ancestors_header(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "x-frame-options" not in response.headers
    assert "https://*.ts.net" in response.headers["content-security-policy"]

