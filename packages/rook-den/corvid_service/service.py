from __future__ import annotations
import json
import hashlib
import secrets
import time
import re
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import date, timedelta
from pathlib import Path
from sqlalchemy import select
from crow import Crow
from creatures import SPECIES_REGISTRY
from .storage import Activity, PetProfile, PetRecord, PushSubscription, SchemeRecord, OutsideOffering, NestEgg, locked_session, utcnow
from .config import settings
from .voice import contextual_line
from .nesting import HATCHLINGS, choose_hatchling, egg_view, validate_egg_image

class PetNotReady(Exception): pass

RITUALS = (
    {"title": "The Coin Decision", "detail": "Rook has arranged a single gold coin under his beak and is waiting for your ruling.", "play_type": "puzzle", "button": "Judge the coin"},
    {"title": "A Feathered Dare", "detail": "He has made three quick hops toward the shadowed corner, then looked back at you. Clearly a chase has been proposed.", "play_type": "chase", "button": "Accept the dare"},
    {"title": "The String Ceremony", "detail": "A length of silver thread has appeared in the middle of the Den. Rook is pretending it is not important.", "play_type": "tug", "button": "Take the other end"},
    {"title": "A Thing Hidden", "detail": "Rook is carrying something behind one wing with a very unconvincing expression of innocence.", "play_type": "hide", "button": "Go looking"},
    {"title": "Tiny Warfare", "detail": "One black foot is planted very firmly on a button. The challenge has been issued.", "play_type": "wrestle", "button": "Challenge him"},
)
AWAY_EVENTS = (
    ("A shiny rearrangement", "Rook has moved the star charm closer to the fox carving. He is waiting to see if you notice."),
    ("A small demand", "Rook has made three laps of the perch and is clearly requesting a game."),
    ("A private discovery", "A bent copper wire has appeared beside the candle. Rook will not explain where it came from."),
    ("An opinion", "Rook has been staring at the locket with profound suspicion. The reasons remain classified."),
)

ROOK_THREADS = {
    "missing_button": (
      {
        "title": "The Case of the Missing Button",
        "detail": "Rook has discovered an empty place in the Cabinet where he insists an important black button used to be.",
        "request": "Tell Rook one suspicious word. He requires a name for the investigation.",
    },
    {
        "title": "The Fox Has Been Accused",
        "detail": "Your word has been entered into evidence. Rook has placed the fox carving under wholly unauthorized surveillance.",
        "request": "Play hide with Rook to search the shadowed corners of the Den.",
    },
    {
        "title": "A Blue Clue Is Required",
        "detail": "The search produced silver thread, dust, and an alibi of doubtful quality. Rook now insists the missing button left a blue clue outside the Den.",
        "request": "Upload a photograph whose name or note includes the word blue.",
    },
    {
        "title": "The Button Was Under Rook",
        "detail": "The blue evidence caused Rook to stand up indignantly. The missing button was beneath his left foot. He has ruled that the fox concealed it there.",
        "request": "Case closed. The finding—and the accusation—remain permanently on record.",
      },
    ),
    "essential_spoon": (
      {"title":"The Spoon Requires Counsel","detail":"The Essential Spoon has been placed in the center of the Den beneath a loop of silver thread. Rook insists it has requested representation.","request":"Feed Rook. Legal work apparently requires provisions."},
      {"title":"Testimony From the Utensil","detail":"Properly provisioned, Rook has listened to the Spoon's statement. It contains one word and several tarnished implications.","request":"Speak the word spoon to Rook so the testimony can be entered accurately."},
      {"title":"The Spoon's Impossible Alibi","detail":"The Spoon claims it was in two Cabinet drawers at once. Rook considers this intellectually promising.","request":"Play puzzle with Rook to test the alibi."},
      {"title":"The Spoon Is Its Own Accomplice","detail":"The puzzle is solved: the Spoon bent itself to create a second silhouette. Rook has appointed it Deputy Minister of Infrastructure.","request":"Matter concluded. The appointment is regrettably permanent."},
    ),
    "clearflame_signal": (
      {"title":"A Signal in the Clearflame","detail":"Rook has been staring into the pale bloom and clicking in a rhythm the locket almost seems to answer.","request":"Set the Den weather to Clearflame."},
      {"title":"The Bloom Answers Back","detail":"Under Clearflame, three blue sparks have gathered along Rook's wing. He is trying very hard not to look impressed.","request":"Fuss over Rook gently while the signal holds."},
      {"title":"A Star Is Requested","detail":"The sparks have settled into a tiny constellation. Rook believes one point is missing and considers this our responsibility.","request":"Offer Rook something with star in its name."},
      {"title":"The Den Has a New Constellation","detail":"The offered star has joined the pattern—at least according to Rook, who has rearranged the evidence beyond independent review.","request":"Signal recorded. Clearflame keeps the rest of its secret."},
    ),
    "fox_bell": (
      {"title":"The Bell That Refuses to Ring","detail":"The tiny fox bell remains perfectly silent. Rook believes this is not absence of sound but deliberate withholding.","request":"Play hide with Rook and search for the missing ring."},
      {"title":"A Fox-Shaped Silence","detail":"The search found no sound, but Rook discovered the fox carving facing seven degrees farther left than before.","request":"Say fox to Rook and record the suspect's name."},
      {"title":"Material Evidence Required","detail":"The accusation is excellent but unsupported. Rook requires an outside-world bell, or at least a photograph willing to claim it is one.","request":"Upload a photograph whose name or note includes bell."},
      {"title":"The Silence Has Confessed","detail":"Presented with the outside bell, the tiny fox bell remained silent more intensely. Rook accepts this as a complete confession.","request":"Case closed. The fox has appealed to nobody in particular."},
    ),
}
ROOK_THREAD_ORDER = tuple(ROOK_THREADS)

MARKET_WARES = (
    {"id":"silver_thread","name":"Silver Thread","price":3,"detail":"A moon-pale length of thread. Rook claims it improves structural dishonesty."},
    {"id":"crooked_key","name":"A Crooked Key","price":5,"detail":"It opens nothing currently known. This has increased its value."},
    {"id":"velvet_scrap","name":"Twilight Velvet","price":4,"detail":"Soft enough for the nest. Dramatic enough for its owner."},
    {"id":"bent_spoon","name":"The Essential Spoon","price":2,"detail":"Bent, tarnished, and apparently critical infrastructure."},
    {"id":"missing_map","name":"A Map With One Corner Missing","price":7,"detail":"The surviving roads all lead somewhere Rook refuses to name."},
    {"id":"fox_bell","name":"A Bell for the Fox","price":6,"detail":"Very small. Completely silent. The merchant denies all implications."},
    {"id":"salt_thimble","name":"A Thimble Full of Salt","price":3,"detail":"Too small for protection. Exactly large enough for an accusation."},
    {"id":"clearflame_glass","name":"Clearflame Glass","price":8,"detail":"A warm gold shard that catches light from rooms that are not currently open."},
    {"id":"black_ribbon","name":"Three Inches of Black Ribbon","price":2,"detail":"Rook has already decided where it belongs and will not be taking questions."},
    {"id":"star_nail","name":"A Star-Headed Nail","price":5,"detail":"Cold iron with a tiny star stamped into its head. Possibly structural. Certainly ominous."},
    {"id":"brass_acorn","name":"The Brass Acorn","price":4,"detail":"It rattles when shaken, but only when the fox carving is not being watched."},
    {"id":"tiny_crown","name":"A Very Small Crooked Crown","price":9,"detail":"Official regalia for a creature who recognizes no legitimate authority."},
)

MARKET_RELICS = (
    {"id":"moon_eaten_mirror","name":"The Moon-Eaten Mirror","price":100,"detail":"A thumb-sized mirror with one silver bite missing. It reflects Rook half a heartbeat too early."},
    {"id":"saints_lost_button","name":"A Saint's Lost Button","price":250,"detail":"Warm brass, black thread, and no agreement whatsoever about which saint misplaced it."},
    {"id":"seven_pin_crown","name":"The Crown of Seven Bent Pins","price":500,"detail":"Ancient regalia according to Rook. Recent sewing debris according to hostile scholarship."},
    {"id":"foxfire_reliquary","name":"The Foxfire Reliquary","price":750,"detail":"Muted teal light breathes behind its tiny locked doors. The fox has misplaced the key on purpose."},
    {"id":"clearflame_egg","name":"An Unhatched Clearflame","price":1000,"detail":"A gold-glass egg containing one patient spark and several very old promises."},
    {"id":"unbuilt_door_key","name":"The Key to an Unbuilt Door","price":1500,"detail":"Heavy iron cut for a lock the Den has not grown yet."},
    {"id":"stolen_midnight","name":"A Minute of Stolen Midnight","price":2000,"detail":"Black sand sealed in violet glass. The label insists the minute was barely being used."},
    {"id":"unreasonable_throne","name":"The Unreasonable Throne","price":3000,"detail":"Crow-sized, velvet-lined, and structurally incapable of encouraging humility."},
)

ALL_MARKET_ITEMS = MARKET_WARES + MARKET_RELICS
RELIC_OPINIONS = {
    "moon_eaten_mirror": "Rook refuses to look directly into it, which naturally means he requires ownership.",
    "saints_lost_button": "He has designated this button a family heirloom in advance of acquiring it.",
    "seven_pin_crown": "Rook considers the crown historically accurate and all criticism politically motivated.",
    "foxfire_reliquary": "He listens at its doors whenever the fox carving pretends not to notice.",
    "clearflame_egg": "One careful claw rests near the glass. He believes the spark knows his name.",
    "unbuilt_door_key": "Rook is already searching the walls for the door that owes him a lock.",
    "stolen_midnight": "He wants the missing minute for private reasons and excellent crimes.",
    "unreasonable_throne": "Rook regards this as basic infrastructure, not an indulgence.",
}

LOCKET_NOTES = (
    "I kept the small bright thing because it reminded me of you.",
    "The room is better when you come back to it.",
    "I heard the rain and decided it belonged in our collection, somehow.",
    "I am not waiting. I am simply here. This is different.",
    "There is a place on the perch that is yours, if you want it.",
    "The shiny things are very nice. You are still my favorite strange thing.",
)

MILESTONE_LABELS = {
    "first_approach": "The first approach",
    "first_food_from_hand": "Food from the hand",
    "first_perch_nearby": "The nearest perch",
    "first_confidence": "A braver day",
    "first_treasure_gift": "The first treasured gift",
    "first_shoulder_perch": "A trusted shoulder",
    "first_song": "The day he sang",
}

class PetService:
    def __init__(self):
        self._active_profile = ContextVar("active_pet_profile", default="rook")

    @property
    def profile_id(self):
        return self._active_profile.get()

    @contextmanager
    def use_profile(self, profile_id: str):
        clean=(profile_id or "rook").strip().lower()
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,39}",clean):
            raise ValueError("That monster profile name is not valid.")
        token=self._active_profile.set(clean)
        try: yield self
        finally: self._active_profile.reset(token)

    def profiles(self):
        with locked_session() as s:
            rows=list(s.scalars(select(PetProfile).order_by(PetProfile.created_at)))
            return [{"id":p.id,"name":p.name,"keeper_names":p.keeper_names,"theme":p.theme} for p in rows]

    def create_profile(self, name: str, species_id: str, keeper_names: list[str] | None=None, theme: dict | None=None, temperament: str="mischievous"):
        if species_id not in SPECIES_REGISTRY: raise ValueError("That species is not available.")
        name=" ".join(name.strip().split())
        base=re.sub(r"[^a-z0-9]+","-",name.casefold()).strip("-")[:32] or "monster"
        with locked_session() as s:
            slug=base; suffix=2
            while s.get(PetProfile,slug): slug=f"{base[:35]}-{suffix}"; suffix+=1
            now=utcnow(); keepers=[str(x).strip()[:40] for x in (keeper_names or []) if str(x).strip()][:4]
            chosen_theme=theme or ({
                "ink":"#281b38","paper":"#fff0fb","accent":"#ff79cf","secondary":"#8c72e8","glow":"#baff78",
                "effect":"opal","space_name":"Opal Grotto",
            } if name.casefold()=="meepers" else {})
            if species_id == "custom_monster":
                chosen_theme={**chosen_theme,"temperament":temperament}
            profile=PetProfile(id=slug,name=name,keeper_names=keepers,theme=chosen_theme,created_at=now,updated_at=now)
            crow=Crow(name=name,species_id=species_id)
            if species_id == "custom_monster":
                temperament_chemistry={
                    "mischievous":{"dopamine":.52,"boredom":.22,"curiosity_trait":.68},
                    "cuddly":{"oxytocin":.42,"trust":.28,"loneliness":.25},
                    "curious":{"curiosity_trait":.82,"dopamine":.44,"wariness":.12},
                    "shy":{"wariness":.38,"trust":.1,"cortisol":.14},
                    "wild":{"adrenaline":.35,"dopamine":.48,"glucose":.78},
                }[temperament]
                for chemical,level in temperament_chemistry.items():
                    crow.biochem.chemicals[chemical].level=level
            s.add(profile); s.add(PetRecord(profile_id=slug,state=crow.to_state(),version=0,last_tick_at=now,updated_at=now)); s.flush()
            s.add(Activity(profile_id=slug,occurred_at=now,source="keeper",action="hatch",summary=f"{name} hatched as a {SPECIES_REGISTRY[species_id].display_name}.",details={}))
            return {"id":slug,"name":name,"keeper_names":keepers,"theme":profile.theme,"pet":self.summary(crow)}

    def update_profile(self, name: str, keeper_names: list[str], theme: dict):
        with locked_session() as s:
            profile=s.get(PetProfile,self.profile_id)
            if not profile: raise ValueError("That monster profile does not exist.")
            profile.name=" ".join(name.strip().split())[:40] or profile.name
            profile.keeper_names=[str(x).strip()[:40] for x in keeper_names if str(x).strip()][:4]
            colors={key:value for key,value in theme.items() if key in {"ink","paper","accent","secondary","glow"} and isinstance(value,str) and re.fullmatch(r"#[0-9a-fA-F]{6}",value)}
            effect=theme.get("effect","none") if theme.get("effect") in {"none","opal","embers","moonlit","moss"} else "none"
            space_name=" ".join(str(theme.get("space_name","Den")).strip().split())[:40] or "Den"
            temperament=profile.theme.get("temperament")
            profile.theme={**colors,"effect":effect,"space_name":space_name,**({"temperament":temperament} if temperament else {})}; profile.updated_at=utcnow()
            crow,record=self._load(s); crow.name=profile.name; record.state=crow.to_state(); record.version+=1; record.updated_at=utcnow()
            return {"id":profile.id,"name":profile.name,"keeper_names":profile.keeper_names,"theme":profile.theme,"pet":self.summary(crow)}

    def profile(self):
        with locked_session() as s:
            profile=s.get(PetProfile,self.profile_id)
            if not profile: raise ValueError("That monster profile does not exist.")
            return {"id":profile.id,"name":profile.name,"keeper_names":profile.keeper_names,"theme":profile.theme}

    def _scheme_record(self, s, kind: str, initial: dict):
        record=s.scalar(select(SchemeRecord).where(SchemeRecord.profile_id==self.profile_id,SchemeRecord.scheme_kind==kind).with_for_update())
        if not record:
            record=SchemeRecord(profile_id=self.profile_id,scheme_kind=kind,state=initial,updated_at=utcnow())
            s.add(record); s.flush()
        return record

    def _offering(self, s, offering_id: int):
        item=s.get(OutsideOffering,offering_id)
        return item if item and item.profile_id==self.profile_id else None

    def nesting(self, include_images=True):
        with locked_session() as s:
            eggs=list(s.scalars(select(NestEgg).where(NestEgg.profile_id==self.profile_id).order_by(NestEgg.id.desc())))
            views=[egg_view(egg) for egg in eggs]
            if not include_images:
                for view in views: view.pop("image_data")
            return {"eggs":views,"active_count":sum(egg.hatched_at is None for egg in eggs)}

    def place_egg(self, source: str, gift_from: str, note: str, image_data: str):
        gift_from=gift_from.strip(); note=note.strip()
        if source not in {"jaclyn","ash"}: raise ValueError("Only the keepers may place eggs in this nest.")
        if not 1 <= len(gift_from) <= 80: raise ValueError("Tell Rook who gifted the egg (1–80 characters).")
        if len(note) > 280: raise ValueError("Keep the egg's story under 280 characters.")
        validate_egg_image(image_data)
        with locked_session() as s:
            self._load(s)
            active=sum(1 for egg in s.scalars(select(NestEgg).where(NestEgg.profile_id==self.profile_id,NestEgg.hatched_at.is_(None))))
            if active >= 3: raise ValueError("Rook can warm three eggs at once. Welcome a hatchling before adding another.")
            days,creature_key=choose_hatchling()
            now=utcnow()
            egg=NestEgg(profile_id=self.profile_id,gift_from=gift_from,note=note,image_data=image_data,placed_at=now,hatch_at=now+timedelta(days=days),creature_key=creature_key)
            s.add(egg); s.flush()
            message=f"Rook tucked the egg from {gift_from} into the warmest part of the nest. He refuses to guess what's inside."
            self._activity(s,source,"egg_placed",message,{"egg_id":egg.id,"gift_from":gift_from})
            return {"message":message,"egg":egg_view(egg)}

    def hatch_egg(self, source: str, egg_id: int):
        if source not in {"jaclyn","ash"}: raise ValueError("Only the keepers may welcome a hatchling.")
        with locked_session() as s:
            egg=s.get(NestEgg,egg_id,with_for_update=True)
            if not egg or egg.profile_id != self.profile_id: raise ValueError("This creature cannot find that egg in their nest.")
            if egg.hatched_at:
                view=egg_view(egg); view.pop("image_data")
                return {"message":"This hatchling has already been welcomed.","egg":view}
            now=utcnow()
            hatch_at=egg.hatch_at.replace(tzinfo=now.tzinfo) if egg.hatch_at.tzinfo is None else egg.hatch_at
            if now < hatch_at: raise ValueError("The shell is still warm and unready. Rook says patience is mandatory.")
            egg.hatched_at=now
            creature=HATCHLINGS[egg.creature_key]
            message=f"The egg from {egg.gift_from} hatched: {creature['name']}! {creature['rook_says']}"
            self._activity(s,source,"egg_hatched",message,{"egg_id":egg.id,"creature":creature["name"],"gift_from":egg.gift_from})
            view=egg_view(egg); view.pop("image_data")
            return {"message":message,"egg":view}

    def _odds_record(self, s):
        return self._scheme_record(s,"odds",{"round":1,"status":"idle","history":[],"jaclyn_wins":0,"ash_wins":0,"pushes":0})
    def _odds_view(self, state):
        status=state.get("status","idle"); next_round=int(state.get("round",1)); shown_round=max(1,next_round-1) if status=="resolved" else next_round
        return {"title":"Rook's Crooked Dice","line":7,"round":shown_round,"status":status,"opener":state.get("opener"),"opener_side":state.get("opener_side"),"other_player":"ash" if state.get("opener")=="jaclyn" else "jaclyn" if state.get("opener")=="ash" else None,"stake":state.get("stake",""),"dice":state.get("dice"),"total":state.get("total"),"winner":state.get("winner"),"message":state.get("message"),"jaclyn_wins":int(state.get("jaclyn_wins",0)),"ash_wins":int(state.get("ash_wins",0)),"pushes":int(state.get("pushes",0)),"history":state.get("history",[])}
    def odds(self):
        with locked_session() as s: return self._odds_view(dict(self._odds_record(s).state))
    def open_odds(self, source: str, side: str, stake: str=""):
        source=source.casefold(); side=side.casefold(); stake=stake.strip()
        if source not in {"jaclyn","ash"}: raise ValueError("Only Jaclyn or Ash may open the dice table.")
        if side not in {"over","under"}: raise ValueError("Choose over or under seven.")
        if len(stake)>100: raise ValueError("Keep the stake under 100 characters.")
        with locked_session() as s:
            record=self._odds_record(s); state=dict(record.state)
            if state.get("status") in {"open","ready"}: raise ValueError("A Crooked Dice round is already waiting.")
            state.update({"status":"open","opener":source,"opener_side":side,"stake":stake,"dice":None,"total":None,"winner":None,"message":f'{source.title()} takes {side} seven. {"The stake: " + stake if stake else "Pride is considered sufficient collateral."}'})
            record.state=state; record.updated_at=utcnow(); self._activity(s,source,"odds_opened",state["message"],{"round":state.get("round",1),"side":side,"stake":stake})
            return {"message":state["message"],"odds":self._odds_view(state)}
    def accept_odds(self, source: str):
        source=source.casefold()
        with locked_session() as s:
            record=self._odds_record(s); state=dict(record.state)
            if state.get("status")!="open": raise ValueError("No open Crooked Dice wager is waiting.")
            if source==state.get("opener"): raise ValueError("The other player must accept this wager.")
            if source not in {"jaclyn","ash"}: raise ValueError("Only Jaclyn or Ash may accept the dice.")
            other_side="under" if state["opener_side"]=="over" else "over"; state["status"]="ready"; state["accepted_by"]=source
            state["message"]=f'{source.title()} accepts {other_side} seven. Rook has both dice and an unreliable expression.'
            record.state=state; record.updated_at=utcnow(); self._activity(s,source,"odds_accepted",state["message"],{"round":state.get("round",1),"side":other_side})
            return {"message":state["message"],"odds":self._odds_view(state)}
    def roll_odds(self, source: str):
        source=source.casefold()
        with locked_session() as s:
            record=self._odds_record(s); state=dict(record.state)
            if state.get("status")!="ready": raise ValueError("Both sides must be locked before Rook rolls.")
            if source not in {state.get("opener"),state.get("accepted_by")}:
                raise ValueError("Only this round's players may tell Rook to roll.")
            dice=[secrets.randbelow(6)+1,secrets.randbelow(6)+1]; total=sum(dice); winner=None
            if total==7:
                state["pushes"]=int(state.get("pushes",0))+1; message=f'Rook rolls {dice[0]} and {dice[1]}: seven exactly. Push. He steals the moral victory.'
            else:
                winning_side="over" if total>7 else "under"; winner=state["opener"] if state["opener_side"]==winning_side else state["accepted_by"]
                key=f"{winner}_wins"; state[key]=int(state.get(key,0))+1; message=f'Rook rolls {dice[0]} and {dice[1]}: {total}, {winning_side} seven. {winner.title()} wins.'
            entry={"round":int(state.get("round",1)),"opener":state["opener"],"opener_side":state["opener_side"],"stake":state.get("stake",""),"dice":dice,"total":total,"winner":winner,"message":message}
            state.update({"status":"resolved","dice":dice,"total":total,"winner":winner,"message":message,"history":[entry,*state.get("history",[])][:12],"round":int(state.get("round",1))+1})
            record.state=state; record.updated_at=utcnow(); self._activity(s,"rook","odds_rolled",message,entry)
            return {"message":message,"odds":self._odds_view(state)}
    def _display_name(self, value, name: str):
        if isinstance(value,str): return value.replace("Scrit",name)
        if isinstance(value,list): return [self._display_name(item,name) for item in value]
        if isinstance(value,dict): return {key:self._display_name(item,name) for key,item in value.items()}
        return value
    def _thread_record(self, s):
        return self._scheme_record(s,"thread",{"current_id":"missing_button","stage":0,"completed":False,"updated_by":None,"history":[]})
    def _thread_view(self, state):
        thread_id=str(state.get("current_id","missing_button")); stages=ROOK_THREADS.get(thread_id,ROOK_THREADS["missing_button"])
        stage=max(0,min(int(state.get("stage",0)),len(stages)-1)); scene=stages[stage]; completed=stage==len(stages)-1
        completed_at=float(state.get("completed_at",0) or 0); wait_days=int(state.get("wait_days",3+(len(state.get("history",[]))%3))); available_at=completed_at+wait_days*86400 if completed_at else None
        return {"id":thread_id,"stage":stage,"total_stages":len(stages),"completed":completed,**scene,"updated_by":state.get("updated_by"),"history":state.get("history",[]),"available_at":available_at,"wait_days":wait_days}
    def thread(self):
        with locked_session() as s:
            record=self._thread_record(s); state=self._normalize_thread_state(record)
            if state.get("completed") and float(state.get("completed_at",0))+int(state.get("wait_days",3))*86400 <= time.time():
                state=self._start_next_thread(record,state)
            return self._thread_view(state)
    def _normalize_thread_state(self, record):
        state=dict(record.state); state.setdefault("current_id","missing_button"); state.setdefault("history",[])
        view=self._thread_view(state)
        if view["completed"] and not state.get("completed_at"):
            state["completed"]=True; state["completed_at"]=time.time(); state["wait_days"]=view["wait_days"]
            state["history"]=[*state["history"],{"id":view["id"],"title":view["title"],"completed_at":state["completed_at"],"completed_by":state.get("updated_by")}]
            record.state=state; record.updated_at=utcnow()
        return state
    def _start_next_thread(self, record, state):
        current=str(state.get("current_id","missing_button")); index=ROOK_THREAD_ORDER.index(current) if current in ROOK_THREAD_ORDER else 0
        state={**state,"current_id":ROOK_THREAD_ORDER[(index+1)%len(ROOK_THREAD_ORDER)],"stage":0,"completed":False,"completed_at":None,"updated_by":None}
        record.state=state; record.updated_at=utcnow(); return state
    def nudge_thread(self, source: str):
        with locked_session() as s:
            record=self._thread_record(s); state=self._normalize_thread_state(record)
            if not self._thread_view(state)["completed"]: raise ValueError("Rook is already occupied. Finish the current preoccupation first.")
            state=self._start_next_thread(record,state); view=self._thread_view(state)
            message=f'Rook is persuaded to become interested in something else: {view["title"]}.'
            self._activity(s,source,"thread_nudged",message,{"thread":view["id"]}); return {"message":message,"thread":view}
    def _thread_matches(self, thread_id: str, stage: int, action: str, value: str):
        value=value.casefold()
        requirements={
          "missing_button":(("talk",None),("play","hide"),("outside_offering","blue")),
          "essential_spoon":(("feed",None),("talk","spoon"),("play","puzzle")),
          "clearflame_signal":(("weather","clearflame"),("pet",None),("gift","star")),
          "fox_bell":(("play","hide"),("talk","fox"),("outside_offering","bell")),
        }
        needed_action,needed_value=requirements[thread_id][stage]
        return action==needed_action and (needed_value is None or needed_value in value)
    def _advance_thread(self, s, source: str, action: str, value: str=""):
        record=self._thread_record(s); state=self._normalize_thread_state(record); view=self._thread_view(state)
        if view["completed"] or not self._thread_matches(view["id"],view["stage"],action,value): return None
        state["stage"]=min(view["stage"]+1,view["total_stages"]-1); state["completed"]=state["stage"]==view["total_stages"]-1; state["updated_by"]=source
        if state["completed"]:
            state["completed_at"]=time.time(); state["wait_days"]=3+(len(state.get("history",[]))%3)
            state["history"]=[*state.get("history",[]),{"id":view["id"],"title":ROOK_THREADS[view["id"]][-1]["title"],"completed_at":state["completed_at"],"completed_by":source}]
        record.state=state; record.updated_at=utcnow(); view=self._thread_view(state)
        message=f'Rook advances the investigation: {view["title"]}. {view["request"]}'
        self._activity(s,source,"thread_advanced",message,{"thread":view["id"],"stage":state["stage"]})
        return message
    def _photo_case_record(self, s):
        return self._scheme_record(s,"photo_cases",{"cases":{}})
    def photo_cases(self):
        theories=("Rook believes it is treasure and is building the legal argument backward from that conclusion.","The object may be evidence. Evidence of what remains classified.","Rook has detected an aura of possible contraband and definite importance.","One bright eye suggests the object has not told us everything.")
        with locked_session() as s:
            state=dict(self._photo_case_record(s).state); cases=state.get("cases",{}); rows=s.scalars(select(OutsideOffering).where(OutsideOffering.profile_id==self.profile_id).order_by(OutsideOffering.id.desc()))
            result=[]
            for item in rows:
                case=cases.get(str(item.id),{}); questions=int(case.get("questions",0)); ruling=case.get("ruling")
                result.append({"offering_id":item.id,"name":item.name,"rook_name":item.rook_name,"image_data":item.image_data,"questions":questions,"ruling":ruling,"status":"closed" if ruling else "unresolved","theory":f'Den law records this object as {ruling}.' if ruling else theories[(item.id+questions)%len(theories)]})
            return {"unresolved":[x for x in result if not x["ruling"]],"closed":[x for x in result if x["ruling"]],"rulings":["treasure","contraband","evidence","haunted","possibly alive","return it immediately"]}
    def question_photo_case(self, source: str, offering_id: int):
        replies=("Rook taps the photograph twice. He considers this testimony.","The locket declines to comment, which Rook enters into evidence.","Rook requests a closer inspection and legal ownership in the same breath.")
        with locked_session() as s:
            if not self._offering(s,offering_id): raise ValueError("That photograph is not in this Cabinet.")
            record=self._photo_case_record(s); state=dict(record.state); cases=dict(state.get("cases",{})); case=dict(cases.get(str(offering_id),{}))
            if case.get("ruling"): raise ValueError("That case already has a ruling.")
            case["questions"]=int(case.get("questions",0))+1; cases[str(offering_id)]=case; state["cases"]=cases; record.state=state; record.updated_at=utcnow(); message=replies[(case["questions"]-1)%len(replies)]
            self._activity(s,source,"photo_case_question",message,{"offering_id":offering_id})
        return {"message":message,"cases":self.photo_cases()}
    def rule_photo_case(self, source: str, offering_id: int, ruling: str):
        allowed={"treasure","contraband","evidence","haunted","possibly alive","return it immediately"}
        if ruling not in allowed: raise ValueError("That ruling is not before the Den.")
        with locked_session() as s:
            item=self._offering(s,offering_id)
            if not item: raise ValueError("That photograph is not in the Cabinet.")
            record=self._photo_case_record(s); state=dict(record.state); cases=dict(state.get("cases",{})); case=dict(cases.get(str(offering_id),{}))
            if case.get("ruling"): raise ValueError("That case already has a ruling.")
            case["ruling"]=ruling; cases[str(offering_id)]=case; state["cases"]=cases; record.state=state; record.updated_at=utcnow(); message=f'Den law now records "{item.name}" as {ruling}. Rook accepts the ruling with suspicious satisfaction.'
            self._activity(s,source,"photo_case_ruling",message,{"offering_id":offering_id,"ruling":ruling})
        return {"message":message,"cases":self.photo_cases()}
    def _flight_record(self, s):
        return self._scheme_record(s,"flight",{"high_score":0,"lifetime_coins":0,"flights":0})
    def shiny_flight(self):
        with locked_session() as s:
            state=dict(self._flight_record(s).state); state.setdefault("coin_balance",int(state.get("lifetime_coins",0))); state.setdefault("purchases",[]); state.setdefault("purchase_records",[]); state.setdefault("coveted_relic",None); return state
    def record_shiny_flight(self, source: str, score: int, coins: int):
        if not 0 <= score <= 10000 or not 0 <= coins <= 500: raise ValueError("That flight score is not possible in this Den.")
        with locked_session() as s:
            record=self._flight_record(s); state=dict(record.state); previous=int(state.get("high_score",0))
            state.setdefault("coin_balance",int(state.get("lifetime_coins",0))); state.setdefault("purchases",[]); state.setdefault("purchase_records",[]); state.setdefault("coveted_relic",None)
            state["high_score"]=max(previous,score); state["lifetime_coins"]=int(state.get("lifetime_coins",0))+coins; state["coin_balance"]+=coins; state["flights"]=int(state.get("flights",0))+1
            record.state=state; record.updated_at=utcnow(); new_best=score>previous
            message=f"Rook returned with {coins} coin{'s' if coins != 1 else ''} and a score of {score}."+(" A new record, obviously." if new_best else "")
            self._activity(s,source,"shiny_flight",message,{"score":score,"coins":coins,"new_best":new_best})
            return {"message":message,"new_best":new_best,**state}
    def market(self):
        with locked_session() as s:
            record=self._flight_record(s); state=dict(record.state); state.setdefault("coin_balance",int(state.get("lifetime_coins",0))); state.setdefault("purchases",[]); state.setdefault("purchase_records",[]); state.setdefault("coveted_relic",None)
            wares=self._market_stock(date.today(),state["purchases"])
            relic=self._market_relic(date.today(),state["purchases"])
            purchase_records={item["item_id"]:item for item in state["purchase_records"]}
            owned=[{**item,"kind":"relic" if item in MARKET_RELICS else "ware","purchase":purchase_records.get(item["id"]),"rook_opinion":RELIC_OPINIONS.get(item["id"])} for item in ALL_MARKET_ITEMS if item["id"] in state["purchases"]]
            coveted=next((item for item in MARKET_RELICS if item["id"]==state["coveted_relic"] and item["id"] not in state["purchases"]),None)
            coveted_view={**coveted,"coins":state["coin_balance"],"percent":min(100,round(state["coin_balance"]/coveted["price"]*100)),"available_now":bool(relic and relic["id"]==coveted["id"]),"rook_opinion":RELIC_OPINIONS[coveted["id"]]} if coveted else None
            rare_view={**relic,"purchased":False,"affordable":state["coin_balance"]>=relic["price"],"coveted":state["coveted_relic"]==relic["id"],"rook_opinion":RELIC_OPINIONS[relic["id"]]} if relic else None
            return {"title":"The Midnight Market","merchant":"The fox carving, wearing a merchant sash and denying everything.","coin_balance":state["coin_balance"],"refreshes":date.today().isoformat(),"rotation_note":"New contraband appears nightly. The locked relic changes weekly.","wares":[{**item,"purchased":False,"affordable":state["coin_balance"]>=item["price"]} for item in wares],"rare_ware":rare_view,"coveted_relic":coveted_view,"purchases":state["purchases"],"owned":owned}
    def _market_stock(self, market_date: date, purchases):
        available=[item for item in MARKET_WARES if item["id"] not in set(purchases)]
        return sorted(available,key=lambda item: hashlib.sha256(f'{market_date.isoformat()}:{item["id"]}'.encode()).digest())[:3]
    def _market_relic(self, market_date: date, purchases):
        available=[item for item in MARKET_RELICS if item["id"] not in set(purchases)]
        year,week,_=market_date.isocalendar()
        ordered=sorted(available,key=lambda item: hashlib.sha256(f'{year}-W{week}:{item["id"]}'.encode()).digest())
        return ordered[0] if ordered else None
    def covet_market_relic(self, source: str, item_id: str):
        requested=item_id.strip().casefold(); relic=next((item for item in MARKET_RELICS if str(item["id"]).casefold()==requested or str(item["name"]).casefold()==requested),None)
        if not relic: raise ValueError("That legendary relic is not known to the fox.")
        with locked_session() as s:
            record=self._flight_record(s); state=dict(record.state); state.setdefault("purchases",[])
            if relic["id"] in state["purchases"]: raise ValueError("Rook already owns that legendary relic.")
            state["coveted_relic"]=relic["id"]; record.state=state; record.updated_at=utcnow()
            message=f'Rook has fixed his attention on {relic["name"]}. The coin hoard now has a purpose.'
            self._activity(s,source,"market_covet",message,{"item_id":relic["id"],"price":relic["price"]})
        return {"message":message,"market":self.market()}
    def buy_market_item(self, source: str, item_id: str):
        with locked_session() as s:
            record=self._flight_record(s); state=dict(record.state); state.setdefault("coin_balance",int(state.get("lifetime_coins",0))); state.setdefault("purchases",[]); state.setdefault("purchase_records",[]); state.setdefault("coveted_relic",None)
            relic=self._market_relic(date.today(),state["purchases"])
            current=[*self._market_stock(date.today(),state["purchases"]),*([relic] if relic else [])]
            requested=item_id.strip().casefold(); item=next((x for x in current if str(x["id"]).casefold()==requested or str(x["name"]).casefold()==requested),None)
            if not item: raise ValueError("That ware is not on tonight's cloth.")
            item_id=str(item["id"])
            if item_id in state["purchases"]: raise ValueError("Rook already owns that suspicious object.")
            if state["coin_balance"]<item["price"]: raise ValueError("Rook rattles the coin purse. It is offensively insufficient.")
            state["coin_balance"]-=item["price"]; state["purchases"].append(item_id); state["purchase_records"].append({"item_id":item_id,"purchased_at":utcnow().isoformat(),"purchased_by":source,"price":item["price"]})
            if state["coveted_relic"]==item_id: state["coveted_relic"]=None
            record.state=state; record.updated_at=utcnow()
            message=f'Rook purchased {item["name"]} for {item["price"]} coins. The fox refuses to provide a receipt.'
            self._activity(s,source,"market_purchase",message,{"item_id":item_id,"price":item["price"]})
        return {"message":message,"market":self.market()}
    def _case_record(self, s):
        return self._scheme_record(s,"evidence",{"id":"fox_carving_moved","evidence_ids":[],"questions":0,"ruling":None})
    def _case_view(self, s, state):
        ids=[int(value) for value in state.get("evidence_ids",[])]
        evidence=[]
        for offering_id in ids:
            item=self._offering(s,offering_id)
            if item: evidence.append({"id":item.id,"name":item.name,"rook_name":item.rook_name,"image_data":item.image_data})
        questions=int(state.get("questions",0)); ruling=state.get("ruling")
        if ruling: theory=f"The Den has ruled: the fox is {ruling}. Rook considers the case closed but not forgotten."
        elif len(evidence)>=2 and questions>=2: theory="The objects form a pattern. Rook has added red thread and refuses to explain the angle of incidence."
        elif evidence: theory="Rook believes the new evidence confirms movement, motive, or excellent taste. Possibly all three."
        else: theory="Rook insists the fox carving moved during the night. His proof is that it looks guilty."
        ready=bool(evidence) and questions>=1 and not ruling
        return {"id":"fox_carving_moved","title":"The Fox Carving Moved","status":"closed" if ruling else "investigating","theory":theory,"evidence":evidence,"questions":questions,"ready_to_rule":ready,"ruling":ruling,"rulings":["haunted","alive","innocent","conspiring with the locket"] if ready else []}
    def evidence_case(self):
        with locked_session() as s: return self._case_view(s,self._case_record(s).state)
    def present_evidence(self, source: str, offering_id: int):
        with locked_session() as s:
            if not self._offering(s,offering_id): raise ValueError("That Cabinet relic does not exist here.")
            record=self._case_record(s); state=dict(record.state)
            if state.get("ruling"): raise ValueError("The fox case has already received its ruling.")
            ids=list(state.get("evidence_ids",[]))
            if offering_id not in ids: ids.append(offering_id)
            state["evidence_ids"]=ids; record.state=state; record.updated_at=utcnow()
            message="Rook pins the relic to the board and draws a deeply accusatory line toward the fox carving."
            self._activity(s,source,"case_evidence",message,{"case":"fox_carving_moved","offering_id":offering_id})
            return {"message":message,"case":self._case_view(s,state)}
    def question_case(self, source: str):
        replies=("Rook reports that the fox was facing three degrees farther left. He will not disclose his measuring instrument.","The locket made no statement. Rook considers this suspicious.","There were scratches near the Cabinet, though some resemble ordinary claw marks. Rook objects to that interpretation.")
        with locked_session() as s:
            record=self._case_record(s); state=dict(record.state)
            if state.get("ruling"): raise ValueError("The ruling has already been entered into Den law.")
            state["questions"]=int(state.get("questions",0))+1; record.state=state; record.updated_at=utcnow(); message=replies[(state["questions"]-1)%len(replies)]
            self._activity(s,source,"case_question",message,{"case":"fox_carving_moved","question":state["questions"]})
            return {"message":message,"case":self._case_view(s,state)}
    def rule_case(self, source: str, ruling: str):
        allowed={"haunted","alive","innocent","conspiring with the locket"}
        if ruling not in allowed: raise ValueError("That ruling is not before the Den.")
        with locked_session() as s:
            record=self._case_record(s); state=dict(record.state); view=self._case_view(s,state)
            if not view["ready_to_rule"]: raise ValueError("Question Rook and present at least one relic before ruling.")
            state["ruling"]=ruling; record.state=state; record.updated_at=utcnow(); message=f"Den law now records the fox carving as {ruling}. Rook looks unbearably vindicated."
            self._activity(s,source,"case_ruling",message,{"case":"fox_carving_moved","ruling":ruling}); self._push_event(s,"A ruling has been entered",message)
            return {"message":message,"case":self._case_view(s,state)}
    def _tug_record(self, s):
        return self._scheme_record(s,"tug",{"position":0,"jaclyn_wins":0,"ash_wins":0,"round":1})
    def _tug_view(self, state):
        return {"position":int(state.get("position",0)),"jaclyn_wins":int(state.get("jaclyn_wins",0)),"ash_wins":int(state.get("ash_wins",0)),"round":int(state.get("round",1)),"goal":5}
    def tug_of_war(self):
        with locked_session() as s: return self._tug_view(self._tug_record(s).state)
    def pull_tug(self, actor: str):
        if actor not in {"jaclyn","ash"}: raise ValueError("Only Jaclyn or Ash may take this rope.")
        with locked_session() as s:
            record=self._tug_record(s); state=dict(record.state); state["position"]=int(state.get("position",0))+(-1 if actor=="jaclyn" else 1)
            winner=None
            if abs(state["position"]) >= 5:
                winner=actor; key=f"{actor}_wins"; state[key]=int(state.get(key,0))+1; state["round"]=int(state.get("round",1))+1; state["position"]=0
                message=f"{actor.title()} wins the round. Rook immediately claims credit for the training regimen."
                self._activity(s,actor,"tug_victory",message,{"winner":actor,"round":state["round"]-1})
            else:
                message=f"{actor.title()} pulls the knot one mark closer. Rook watches with open partisanship."
                self._activity(s,actor,"tug_pull",message,{"actor":actor,"position":state["position"]})
            record.state=state; record.updated_at=utcnow()
            return {"message":message,"winner":winner,"tug":self._tug_view(state)}
    def outside_offerings(self, limit=24):
        with locked_session() as s:
            rows=s.scalars(select(OutsideOffering).where(OutsideOffering.profile_id==self.profile_id).order_by(OutsideOffering.id.desc()).limit(limit))
            return [{"id":row.id,"name":row.name,"note":row.note,"image_data":row.image_data,"rook_name":row.rook_name,"verdict":row.verdict,"created_at":row.created_at.isoformat()} for row in rows]
    def add_outside_offering(self, source: str, name: str, note: str, image_data: str):
        name=name.strip(); note=note.strip()
        if not 1 <= len(name) <= 80: raise ValueError("Give the offering a name between 1 and 80 characters.")
        if len(note) > 280: raise ValueError("Keep its story under 280 characters.")
        allowed_image = image_data.startswith(("data:image/webp;base64,", "data:image/jpeg;base64,"))
        if not allowed_image or len(image_data) > 1_400_000: raise ValueError("That image could not be prepared as a small private offering.")
        titles=("The Questionable Relic","The Excellent Small Object","The Evidence","The Gleaming Suspicion","The Outside-World Prize")
        verdicts=("Rook turns it over in his mind, approves of its shape, and claims it for the Cabinet.","One bright eye narrows. This is either treasure or evidence. He sees no meaningful distinction.","He taps the offering once, very gently, then stands on it. Accepted.","Rook considers its history classified and its ownership settled.","A pleased throat-click. The object has passed inspection and acquired importance.")
        seed=sum(map(ord,name+note)); rook_name=f"{titles[seed % len(titles)]}: {name}"
        verdict=verdicts[(seed//3) % len(verdicts)]
        with locked_session() as s:
            row=OutsideOffering(profile_id=self.profile_id,name=name,note=note,image_data=image_data,rook_name=rook_name,verdict=verdict,created_at=utcnow()); s.add(row); s.flush()
            self._activity(s,source,"outside_offering",f'Rook accepted "{name}" from the outside world.',{"offering_id":row.id,"rook_name":rook_name})
            thread_message=self._advance_thread(s,source,"outside_offering",f"{name} {note}")
            return {"message":f"{verdict} {thread_message or ''}".strip(),"offering":{"id":row.id,"name":name,"note":note,"image_data":image_data,"rook_name":rook_name,"verdict":verdict,"created_at":row.created_at.isoformat()}}
    def _load(self, session):
        record = session.scalar(select(PetRecord).where(PetRecord.profile_id == self.profile_id).with_for_update())
        if not record: raise PetNotReady("Your pet has not hatched yet. Complete setup first.")
        crow = Crow(); crow.load_state(record.state)
        return crow, record
    def setup(self, name: str, species_id: str):
        if species_id not in SPECIES_REGISTRY: raise ValueError("That species is not available.")
        with locked_session() as s:
            if s.scalar(select(PetRecord).where(PetRecord.profile_id==self.profile_id)): raise ValueError("Your pet is already set up.")
            crow = Crow(name=name, species_id=species_id); now=utcnow()

            if not s.get(PetProfile,self.profile_id): s.add(PetProfile(id=self.profile_id,name=name,keeper_names=["Jaclyn","Ash"],theme={},created_at=now,updated_at=now))
            s.add(PetRecord(profile_id=self.profile_id, state=crow.to_state(), last_tick_at=now, updated_at=now))
            self._activity(s, "jaclyn", "hatch", f"{name} hatched as a {SPECIES_REGISTRY[species_id].display_name}.", {})
            return self.summary(crow)
    def _activity(self, s, source, action, summary, details):
        s.add(Activity(profile_id=self.profile_id, occurred_at=utcnow(), source=source, action=action, summary=summary[:500], details=details))
    def _save(self, s, crow, record, source, action, event):
        record.state=crow.to_state(); record.version += 1; record.updated_at=utcnow()
        self._activity(s, source, action, event.get("message", action), event)
        return {"message": event.get("message", "Done."), "event": event, "pet": self.summary(crow)}
    def summary(self, crow):
        status=crow.status(); status["portrait"]=crow.portrait(); status["species_id"]=crow.species_id; status["den_mood"]=crow.den_mood
        return self._display_name(status,crow.name)
    def _pending_gift(self, crow):
        gifts=[t for t in crow.collection.trinkets if t.times_shown > 0 and not t.accepted and not t.declined]
        if not gifts: return None
        item=max(gifts,key=lambda t:t.times_shown)
        return {"content":item.content,"source":item.source,"times_offered":item.times_shown}
    def _relationship_view(self, s, crow):
        rows=list(s.scalars(select(Activity).where(Activity.profile_id==self.profile_id,Activity.source.in_(["jaclyn","ash"])).order_by(Activity.id.desc()).limit(200)))
        people={}
        for person in ("jaclyn","ash"):
            own=[row for row in rows if row.source==person]
            gifts=[t.content for t in crow.collection.trinkets if t.source==f"gift_from_{person}"][-3:]
            words=[t.content[:90] for t in crow.collection.trinkets if t.source==f"talk_from_{person}"][-3:]
            games=[row.details.get("play_type") or str(row.details.get("stimulus","")).removeprefix("play_") for row in own if row.action=="play"]
            games=[game for game in games if game]
            favorite=max(set(games),key=games.count) if games else None
            people[person]={"interactions":len(own),"words_kept":words,"gifts_kept":gifts,"favorite_shared_game":favorite,"last_event":own[0].summary if own else None,"last_seen":own[0].occurred_at.isoformat() if own else None}
        tug=self._tug_view(self._tug_record(s).state); thread=self._thread_view(self._normalize_thread_state(self._thread_record(s)))
        return {**people,"family":{"shared_interactions":len(rows),"completed_preoccupations":thread["history"],"tug_wins":{"jaclyn":tug["jaclyn_wins"],"ash":tug["ash_wins"]},"cabinet_size":len(crow.collection.trinkets)}}
    def relationships(self):
        with locked_session() as s:
            crow,_=self._load(s); return self._relationship_view(s,crow)
    def concise_summary(self):
        with locked_session() as s:
            crow,_=self._load(s); status=self.summary(crow); drives=status.get("drives",{})
            needs={key:float(drives.get(key,0)) for key in ("hunger","boredom","loneliness","fatigue","cortisol")}
            need=max(needs,key=needs.get); latest=s.scalar(select(Activity).where(Activity.profile_id==self.profile_id,Activity.action.not_in(["lifecycle_tick"])).order_by(Activity.id.desc()))
            thread=self._thread_view(self._normalize_thread_state(self._thread_record(s))); pending=self._pending_gift(crow)
            return {"name":crow.name,"mood":status["mood"],"strongest_need":{"name":need,"level":round(needs[need],2)},"behavior":status["behavior"],"latest_meaningful_event":{"source":latest.source,"action":latest.action,"summary":latest.summary,"at":latest.occurred_at.isoformat()} if latest else None,"pending_gift":pending,"current_request":{"title":thread["title"],"request":thread["request"],"completed":thread["completed"],"updated_by":thread["updated_by"]},"relationship_with_ash":self._relationship_view(s,crow)["ash"]}
    def status(self):
        with locked_session() as s:
            crow,_=self._load(s); result=self.summary(crow); thread=self._thread_view(self._normalize_thread_state(self._thread_record(s)))
            result["pending_gift"]=self._pending_gift(crow); result["current_request"]={"title":thread["title"],"request":thread["request"],"completed":thread["completed"]}
            return result
    def act(self, source: str, action: str, value: str | None=None):
        with locked_session() as s:
            crow, record=self._load(s)
            if action in {"feed","pet"}: event=crow.interact(action)
            elif action == "talk":
                event=crow.interact("talk"); event["spoken_text"]=value
                if value: crow.collection.collect_fragment(value, source=f"talk_from_{source}", mood=event["mood"], chem_state=crow.biochem.get_state())
            elif action == "play": event=crow.play_specific(value or "chase")
            elif action == "gift": event=crow.receive_gift(value or "", giver=source)
            elif action == "trade": event=crow.propose_trade(value or "", giver=source)
            elif action in {"accept","decline"}:
                gifts=[t for t in crow.collection.trinkets if t.times_shown > 0 and not t.accepted and not t.declined]
                if not gifts: raise ValueError("There is no offered gift waiting for a response.")
                item=max(gifts,key=lambda t:t.times_shown); (crow.collection.accept_gift if action=="accept" else crow.collection.decline_gift)(item.content)
                event=crow.interact("gift_accepted" if action=="accept" else "gift_declined"); event["gift"]=item.content
            else: raise ValueError("That pet action is not available.")
            flight_state=dict(self._flight_record(s).state); owned=list(flight_state.get("purchases",[]))
            recent=[str(entry.get("stimulus","")) for entry in crow.action_history[-3:]]
            aside=contextual_line(action,source,str(event.get("mood","")),crow.den_mood,crow.total_interactions,owned,recent)
            if aside: event["message"]=f'{event.get("message","")} {aside}'.strip()
            thread_message=self._advance_thread(s,source,action,value or "")
            if thread_message: event["message"]=f'{event.get("message","")} {thread_message}'.strip()
            return self._save(s,crow,record,source,action,event)
    def nest(self):
        with locked_session() as s:
            crow,_=self._load(s); return {"description":crow.collection.nest_description(),"items":crow.collection.get_inventory()}
    def history(self):
        with locked_session() as s:
            crow,_=self._load(s); return crow.collection.archaeology()
    def activity(self, limit=100):
        with locked_session() as s:
            query=(
                select(Activity)
                .where(Activity.profile_id==self.profile_id,Activity.action != "lifecycle_tick")
                .order_by(Activity.id.desc())
                .limit(limit)
            )
            return [{"at":a.occurred_at.isoformat(),"source":a.source,"action":a.action,"summary":a.summary,"details":a.details} for a in s.scalars(query)]
    def _caretaker_note_view(self, note):
        return {
            "id": note.id,
            "author": note.source,
            "recipient": note.details.get("recipient"),
            "text": note.details.get("text", ""),
            "rook_mark": note.details.get("rook_mark", "delivered"),
            "rook_annotation": note.details.get("rook_annotation"),
            "at": note.occurred_at.isoformat(),
        }
    def caretaker_notes(self, limit=50):
        with locked_session() as s:
            notes=s.scalars(select(Activity).where(Activity.profile_id==self.profile_id,Activity.action=="caretaker_note").order_by(Activity.id.desc()).limit(limit))
            return [self._caretaker_note_view(note) for note in notes]
    def leave_caretaker_note(self, source: str, text: str):
        source={"mobile":"jaclyn","chatgpt":"ash"}.get(source.lower(),source.lower())
        if source not in {"jaclyn","ash"}: raise ValueError("Only Jaclyn or Ash may leave a keeper note.")
        text=" ".join(text.strip().split())
        if not 1 <= len(text) <= 280: raise ValueError("Keep the note between 1 and 280 characters.")
        recipient="ash" if source=="jaclyn" else "jaclyn"
        fate=hashlib.sha256(f"{source}:{text}".encode()).digest()[0] % 7
        rook_mark="pinned" if fate==0 else "cabinet" if fate==1 else "delivered"
        annotations=(
            "Rook has underlined one word. He refuses to identify which one.",
            "Rook added a small beak-shaped mark in the margin.",
            "Rook inspected this twice and has registered no formal objection.",
            "A black feather now serves as the bookmark.",
        )
        rook_annotation=annotations[fate % len(annotations)] if fate in {0,1,3,5} else None
        author_name="Jaclyn" if source=="jaclyn" else "Ash"
        recipient_name="Ash" if recipient=="ash" else "Jaclyn"
        with locked_session() as s:
            note=Activity(
                profile_id=self.profile_id,
                occurred_at=utcnow(),
                source=source,
                action="caretaker_note",
                summary=f"{author_name} left {recipient_name} a note.",
                details={"recipient":recipient,"text":text,"rook_mark":rook_mark,"rook_annotation":rook_annotation},
            )
            s.add(note); s.flush()
            result=self._caretaker_note_view(note)
        if rook_mark=="pinned": message=f"Your note is pinned above the Chronicle Desk. {rook_annotation}"
        elif rook_mark=="cabinet": message=f"Rook delivered your note, then filed it in the Cabinet without permission. {rook_annotation}"
        else: message=f"Your note is waiting for {recipient_name}." + (f" {rook_annotation}" if rook_annotation else "")
        return {"message":message,"note":result,"notes":self.caretaker_notes()}
    def ritual(self):
        with locked_session() as s:
            crow,_=self._load(s)
            ritual=RITUALS[(date.today().toordinal()+sum(map(ord,crow.name))) % len(RITUALS)].copy()
            ritual["date"] = date.today().isoformat()
            return ritual
    def locket_note(self):
        with locked_session() as s:
            crow,_=self._load(s)
            note=LOCKET_NOTES[(date.today().toordinal()+sum(map(ord,crow.name))) % len(LOCKET_NOTES)]
            return {"from":crow.name,"text":note,"date":date.today().isoformat()}
    def memories(self):
        with locked_session() as s:
            crow,_=self._load(s)
            fragments=[t for t in crow.collection.trinkets if t.source.startswith("talk_from_")]
            favorites=sorted(fragments,key=lambda t:(t.treasured,t.effective_value,t.collected_at),reverse=True)[:3]
            treasures=sorted((t for t in crow.collection.trinkets if t.treasured or t.accepted),key=lambda t:(t.treasured,t.effective_value),reverse=True)[:3]
            games=[entry.get("stimulus","").removeprefix("play_") for entry in crow.action_history if entry.get("stimulus","").startswith("play_")]
            favorite_game=max(set(games),key=games.count) if games else None
            moments=[MILESTONE_LABELS[key] for key in crow.fired_milestones if key in MILESTONE_LABELS][-3:]
            recent=None
            if crow.action_history:
                latest=crow.action_history[-1]; stimulus=str(latest.get("stimulus","")); mood=str(latest.get("mood",""))
                labels={"feed":"You fed him.","pet":"You fussed over him.","talk":"You spoke to him.","play_chase":"You chased shadows together.","play_puzzle":"You solved a small mystery together.","play_hide":"You played at secrets together.","play_wrestle":"You committed tiny warfare together.","play_tug":"You played tug with Rook."}
                recent={"label":labels.get(stimulus,"Something in the Den caught his attention."),"mood":mood}
            opinions=("Still investigating the blue glass.","Certain the locket contains something important.","Firmly opposed to any plan that ends the game too early.","Suspicious of Tuesdays. The reasons remain classified.")
            opinion=opinions[(date.today().toordinal()+crow.total_interactions) % len(opinions)]
            return {"words":[t.content[:90] for t in favorites],"treasures":[t.content[:90] for t in treasures],"favorite_game":favorite_game,"moments":moments,"recent":recent,"opinion":opinion}
    def set_den_mood(self, mood: str):
        if mood not in {"seasonal", "rain", "ember", "winter", "clearflame"}: raise ValueError("That Den weather is not available.")
        with locked_session() as s:
            crow,record=self._load(s); crow.den_mood=mood; record.state=crow.to_state(); record.version+=1; record.updated_at=utcnow()
            self._activity(s,"jaclyn","den_mood",f"The Den settled into {mood}.",{"mood":mood})
            self._advance_thread(s,"jaclyn","weather",mood)
            return self.summary(crow)
    def away_event(self):
        with locked_session() as s:
            crow,_=self._load(s)
            return next((event for event in reversed(crow.den_events) if not event.get("seen")), None)
    def acknowledge_away_event(self):
        with locked_session() as s:
            crow,record=self._load(s)
            for event in reversed(crow.den_events):
                if not event.get("seen"): event["seen"]=True; break
            record.state=crow.to_state(); record.version+=1; record.updated_at=utcnow()
            return {"ok":True}
    def save_push_subscription(self, subscription: dict):
        endpoint=subscription.get("endpoint","")
        keys=subscription.get("keys",{})
        if not endpoint.startswith("https://") or not keys.get("p256dh") or not keys.get("auth"): raise ValueError("That notification subscription is incomplete.")
        with locked_session() as s:
            existing=s.get(PushSubscription,endpoint)
            if existing: existing.subscription=subscription
            else: s.add(PushSubscription(endpoint=endpoint,subscription=subscription,created_at=utcnow()))
        return {"ok":True}
    def remove_push_subscription(self, endpoint: str):
        with locked_session() as s:
            existing=s.get(PushSubscription,endpoint)
            if existing: s.delete(existing)
        return {"ok":True}
    def _push_event(self, s, title: str, detail: str):
        if not settings.vapid_private_key or not settings.vapid_public_key: return {"configured":False,"subscriptions":0,"delivered":0}
        from pywebpush import WebPushException, webpush
        payload=json.dumps({"title":f"Rook: {title}","body":detail,"url":"/"})
        subscriptions=list(s.scalars(select(PushSubscription))); delivered=0
        for subscription in subscriptions:
            try:
                webpush(subscription_info=subscription.subscription,data=payload,vapid_private_key=settings.vapid_private_key,vapid_claims={"sub":settings.vapid_subject},ttl=3600)
                delivered+=1
            except WebPushException as exc:
                if exc.response is not None and exc.response.status_code in {404,410}: s.delete(subscription)
        return {"configured":True,"subscriptions":len(subscriptions),"delivered":delivered}
    def test_push(self):
        with locked_session() as s:
            result=self._push_event(s,"A test note","Rook has confirmed that this phone remains within scolding distance.")
            if not result["configured"]: return {**result,"message":"Rook's notification keys are not configured."}
            if not result["subscriptions"]: return {**result,"message":"Rook does not currently have a registered phone. Enable his notes first."}
            if not result["delivered"]: return {**result,"message":"Rook tried, but no registered phone accepted the test note."}
            return {**result,"message":f'Rook sent the test note to {result["delivered"]} registered phone{"s" if result["delivered"] != 1 else ""}.'}
    def tick_due(self, force=False):
        with locked_session() as s:
            crow,record=self._load(s)
            last_tick = record.last_tick_at
            if last_tick.tzinfo is None: last_tick = last_tick.replace(tzinfo=utcnow().tzinfo)
            elapsed=(utcnow()-last_tick).total_seconds(); ticks=min(int(elapsed//300), 120)
            if force: ticks=max(1,ticks)
            if not ticks: return {"message":"No life tick is due yet.","ticks":0,"pet":self.summary(crow)}
            events=crow.tick(ticks); record.last_tick_at=utcnow()
            now=time.time()
            if now-crow.last_den_event_time > 43200:
                title,detail=AWAY_EVENTS[(int(now)//43200+crow.total_interactions) % len(AWAY_EVENTS)]
                crow.den_events.append({"title":title,"detail":detail,"at":utcnow().isoformat(),"seen":False})
                crow.last_den_event_time=now
                self._activity(s,"rook","away_event",detail,{"title":title})
                self._push_event(s,title,detail)
            outcome = self._save(s,crow,record,"system","lifecycle_tick",{"message":f"{crow.name} lived through {ticks} quiet tick(s).","events":events,"ticks":ticks})
            outcome["ticks"] = ticks
            return outcome
    def export_backup(self):
        with locked_session() as s:
            crow,record=self._load(s); return {"format":"corvid-backup-v1","exported_at":utcnow().isoformat(),"state":record.state}
    def import_backup(self, backup):
        state=backup.get("state",backup)
        test=Crow(); test.load_state(state)
        with locked_session() as s:
            record=s.scalar(select(PetRecord).where(PetRecord.profile_id==self.profile_id))
            if record: record.state=state; record.version+=1; record.updated_at=utcnow(); record.last_tick_at=utcnow()
            else: s.add(PetRecord(profile_id=self.profile_id,state=state,last_tick_at=utcnow(),updated_at=utcnow()))
            self._activity(s,"system","restore","A private backup was restored.",{})
        return self.status()
    def migrate_json(self, path):
        return self.import_backup({"state":json.loads(Path(path).read_text(encoding="utf-8"))})

pet_service=PetService()
