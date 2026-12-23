import io, time, sys
import httpx
from PIL import Image, ImageDraw

B = "http://127.0.0.1:3000"
H = {"Origin": B}
PW = "FitlyTest1"
STAMP = int(time.time())
results = []

def check(name, cond, extra=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)) if (extra and not cond) else ""))

def new_client(email, name=None, signup=False):
    c = httpx.Client(base_url=B, headers=H, timeout=90)
    if signup:
        r = c.post("/api/auth/signup", json={"name": name, "email": email, "password": PW})
        assert r.status_code in (200, 201), r.text
    else:
        r = c.post("/api/auth/login", json={"email": email, "password": PW})
        assert r.status_code == 200, r.text
    return c

maya = new_client("tester@example.com")
names = ["Ava Kowalski", "Noah Silva", "Zoe Martin", "Liam Novak"]
clients = {}
for n in names:
    first = n.split()[0]
    clients[first] = new_client(f"{first.lower()}{STAMP}@example.com", name=n, signup=True)

feed = maya.get("/api/community").json()["posts"]
check("maya has 2 posts before test", len(feed) == 2, len(feed))
P1, P2 = feed[0]["id"], feed[1]["id"]
raw_feed = clients["Ava"].get("/api/community").text
check("feed has no email", "@example.com" not in raw_feed)
check("feed has no full name", "Kowalski" not in raw_feed)
sample_post = clients["Ava"].get("/api/community").json()["posts"][0]
check("post payload has no user_id/outfit_id", "user_id" not in sample_post and "outfit_id" not in sample_post, list(sample_post.keys()))
check("author payload has no id", "id" not in sample_post["author"], sample_post["author"])

# --- comment author name is shortened ---
r = clients["Ava"].post(f"/api/community/{P1}/comments", json={"body": "Great layering here."})
check("ava comment created 201", r.status_code == 201, r.text)
c_ava = r.json()["comment"]
check("comment shows first name only", c_ava["author"]["name"] == "Ava", c_ava["author"])
check("comment payload has no full name/id", "Kowalski" not in r.text and "id" not in c_ava["author"], c_ava["author"])

# --- hide comment ---
r = clients["Noah"].post(f"/api/community/{P1}/comments", json={"body": "Noah comment to hide"})
c_noah = r.json()["comment"]["id"]
r = clients["Ava"].post("/api/community/hide", json={"targetType": "comment", "targetId": c_noah, "hide": True})
check("hide comment 200", r.status_code == 200 and r.json()["hidden"] is True, r.text)
ava_comments = [c["id"] for c in clients["Ava"].get(f"/api/community/{P1}/comments").json()["comments"]]
noah_comments = [c["id"] for c in clients["Noah"].get(f"/api/community/{P1}/comments").json()["comments"]]
check("hidden comment gone for Ava", c_noah not in ava_comments, ava_comments)
check("hidden comment still visible to Noah", c_noah in noah_comments, noah_comments)
clients["Ava"].post("/api/community/hide", json={"targetType": "comment", "targetId": c_noah, "hide": False})
ava_comments = [c["id"] for c in clients["Ava"].get(f"/api/community/{P1}/comments").json()["comments"]]
check("unhide comment shows again", c_noah in ava_comments, ava_comments)

# --- report comment: 3 distinct reporters hide it ---
r = clients["Liam"].post(f"/api/community/{P1}/comments", json={"body": "Liam comment to report"})
c_liam = r.json()["comment"]["id"]
r1 = clients["Ava"].post("/api/community/reports", json={"targetType": "comment", "targetId": c_liam, "reason": "spam"})
check("comment report 1 not hidden", r1.status_code == 201 and r1.json()["hidden"] is False, r1.text)
r2 = clients["Noah"].post("/api/community/reports", json={"targetType": "comment", "targetId": c_liam, "reason": "spam"})
check("comment report 2 not hidden", r2.status_code == 201 and r2.json()["hidden"] is False, r2.text)
r3 = clients["Zoe"].post("/api/community/reports", json={"targetType": "comment", "targetId": c_liam, "reason": "harassment"})
check("comment report 3 auto-hides", r3.status_code == 201 and r3.json()["hidden"] is True, r3.text)
ids_now = [c["id"] for c in clients["Ava"].get(f"/api/community/{P1}/comments").json()["comments"]]
check("reported comment gone for everyone", c_liam not in ids_now, ids_now)
p1_count = [p["comment_count"] for p in clients["Ava"].get("/api/community").json()["posts"] if p["id"] == P1]
check("visible comment_count excludes hidden comment", p1_count == [2], p1_count)

# --- hide post ---
r = clients["Ava"].post("/api/community/hide", json={"targetType": "post", "targetId": P1, "hide": True})
check("hide post 200", r.status_code == 200, r.text)
ava_feed = [p["id"] for p in clients["Ava"].get("/api/community").json()["posts"]]
noah_feed = [p["id"] for p in clients["Noah"].get("/api/community").json()["posts"]]
check("hidden post gone for Ava", P1 not in ava_feed, ava_feed)
check("hidden post still visible to Noah", P1 in noah_feed, noah_feed)
clients["Ava"].post("/api/community/hide", json={"targetType": "post", "targetId": P1, "hide": False})
ava_feed = [p["id"] for p in clients["Ava"].get("/api/community").json()["posts"]]
check("unhide post shows again", P1 in ava_feed, ava_feed)

# --- report post: duplicate from same member does not count twice ---
a1 = clients["Ava"].post("/api/community/reports", json={"targetType": "post", "targetId": P2, "reason": "spam"})
a1b = clients["Ava"].post("/api/community/reports", json={"targetType": "post", "targetId": P2, "reason": "other"})
n1 = clients["Noah"].post("/api/community/reports", json={"targetType": "post", "targetId": P2, "reason": "stolen"})
check("post report: duplicate does not count", a1.json().get("hidden") is False and a1b.json().get("hidden") is False and n1.json().get("hidden") is False, (a1.text, a1b.text, n1.text))
z1 = clients["Zoe"].post("/api/community/reports", json={"targetType": "post", "targetId": P2, "reason": "unsafe"})
check("post report 3 auto-hides", z1.status_code == 201 and z1.json()["hidden"] is True, z1.text)
maya_feed = [p["id"] for p in maya.get("/api/community").json()["posts"]]
check("auto-hidden post gone from feed", P2 not in maya_feed and P1 in maya_feed, maya_feed)
check("comments on hidden post 404", maya.get(f"/api/community/{P2}/comments").status_code == 404)
check("like on hidden post 404", maya.post(f"/api/community/{P2}/like", json={}).status_code == 404)
check("comment on hidden post 404", maya.post(f"/api/community/{P2}/comments", json={"body": "hi"}).status_code == 404)

# --- validation / auth ---
check("report nonexistent 404", clients["Ava"].post("/api/community/reports", json={"targetType": "post", "targetId": "nope", "reason": "spam"}).status_code == 404)
check("report bad reason 400", clients["Ava"].post("/api/community/reports", json={"targetType": "post", "targetId": P1, "reason": "because"}).status_code == 400)
check("report bad targetType 400", clients["Ava"].post("/api/community/reports", json={"targetType": "user", "targetId": P1, "reason": "spam"}).status_code == 400)
anon = httpx.Client(base_url=B, headers=H, timeout=30)
check("anonymous report 401", anon.post("/api/community/reports", json={"targetType": "post", "targetId": P1, "reason": "spam"}).status_code == 401)
check("anonymous hide 401", anon.post("/api/community/hide", json={"targetType": "post", "targetId": P1, "hide": True}).status_code == 401)
evil = httpx.Client(base_url=B, headers={"Origin": "https://evil.example"}, timeout=30)
evil.post("/api/auth/login", json={"email": "tester@example.com", "password": PW})
check("cross-origin report 403", evil.post("/api/community/reports", json={"targetType": "post", "targetId": P1, "reason": "spam"}).status_code == 403)
check("cross-origin hide 403", evil.post("/api/community/hide", json={"targetType": "post", "targetId": P1, "hide": True}).status_code == 403)

# --- deleting a shared clothing item removes the shared look ---
dana = new_client(f"dana{STAMP}@example.com", name="Dana Reid", signup=True)
def img(color):
    im = Image.new("RGB", (400, 500), color)
    d = ImageDraw.Draw(im)
    d.rectangle([80, 90, 320, 410], outline=(20, 20, 20), width=8)
    b = io.BytesIO(); im.save(b, "JPEG"); b.seek(0)
    return b.getvalue()
ups = []
for cat, col in [("tshirt", (40, 120, 70)), ("pants", (40, 60, 140)), ("sneakers", (230, 230, 225))]:
    ups.append(dana.post("/api/items", data={"category": cat}, files=[("files", (f"{cat}.jpg", img(col), "image/jpeg"))]))
check("dana uploaded 3 items", all(u.status_code in (200, 201) for u in ups), [u.text[:150] for u in ups if u.status_code not in (200, 201)])
items = dana.get("/api/items").json()["items"]
check("dana items count 3", len(items) == 3, [(i["name"], i["category"]) for i in items])
gen = dana.post("/api/outfits/generate", json={"count": 3})
check("dana generated outfits", gen.status_code == 200, gen.text[:300])
gout = gen.json()["outfits"][0]
check("generated outfit has items", len(gout["items"]) >= 2, [i["name"] for i in gout["items"]])
sh = dana.post("/api/community", json={"outfitId": gout["id"], "caption": "Dana test share"})
check("dana shared look 201", sh.status_code == 201, sh.text[:300])
dpost = sh.json()["post"]
item_to_delete = dpost["items"][0]
check("dana post shows first name only", dpost["author"]["name"] == "Dana", dpost["author"])
img1 = maya.get(f"/api/community/image/{item_to_delete['id']}?v=thumb")
check("shared image serves before delete", img1.status_code == 200, img1.status_code)
dele = dana.request("DELETE", f"/api/items/{item_to_delete['id']}")
check("dana item deleted 200", dele.status_code == 200, dele.text[:200])
after_maya = [p["id"] for p in maya.get("/api/community").json()["posts"]]
check("shared look removed after item delete", dpost["id"] not in after_maya, after_maya)
check("post comments route 404 after item delete", maya.get(f"/api/community/{dpost['id']}/comments").status_code == 404)
check("deleted item image route 404", maya.get(f"/api/community/image/{item_to_delete['id']}?v=thumb").status_code == 404)
other_item = dpost["items"][1]["id"]
check("other item image route 404 (look removed)", maya.get(f"/api/community/image/{other_item}?v=thumb").status_code == 404)
check("no orphan posts for dana", dana.get("/api/community?mine=1").json()["posts"] == [])
check("maya wall still has P1 only", [p["id"] for p in maya.get("/api/community").json()["posts"]] == [P1])

# --- cleanup: delete all test accounts (cascades comments, reports, hides, items, uploads) ---
for first, c in list(clients.items()) + [("Dana", dana)]:
    rr = c.request("DELETE", "/api/settings", json={"password": PW})
    if rr.status_code != 200:
        print("cleanup account failed", first, rr.status_code, rr.text[:200])
        check("cleanup account " + first, False)
final = maya.get("/api/community").json()["posts"]
final_ids = sorted(p["id"] for p in final)
check("wall restored to 2 maya posts", final_ids == sorted([P1, P2]), final_ids)
check("wall has 0 comments after cleanup", all(p["comment_count"] == 0 for p in final), [(p["comment_count"]) for p in final])
check("wall has 0 likes after cleanup", all(p["like_count"] == 0 for p in final), [(p["like_count"]) for p in final])

failed = [n for n, okv in results if not okv]
print(f"\n{len(results) - len(failed)}/{len(results)} passed")
if failed:
    print("FAILED:", failed)
    sys.exit(1)
