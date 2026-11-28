"""Moteur de recommandation hybride : contenu (TF-IDF) + collaboratif (item-item) + règles pédagogiques."""
import math
import re
from collections import Counter, defaultdict

LEVEL_ORDER = {"BEGINNER": 0, "INTERMEDIATE": 1, "ADVANCED": 2}
DOMAIN_LABEL = {"DATA": "Data", "NETWORK": "Réseaux", "DEV": "Développement", "SECURITY": "Cybersécurité"}
W_CONTENT, W_PROFILE, W_COLLAB = 0.35, 0.30, 0.20
LOW, HIGH = 5, 8  # moyenne < 5 : révision ; >= 8 : niveau supérieur


def tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-zàâçéèêëîïôûùüÿœ0-9+#]{3,}", (text or "").lower())]


def tfidf_vectors(docs: list[list[str]]) -> list[dict[str, float]]:
    df = Counter(t for d in docs for t in set(d))
    n = len(docs)
    out = []
    for d in docs:
        tf = Counter(d)
        out.append({t: (c / max(len(d), 1)) * (math.log((1 + n) / (1 + df[t])) + 1) for t, c in tf.items()})
    return out


def cosine(a: dict, b: dict) -> float:
    if not a or not b:
        return 0.0
    dot = sum(v * b.get(t, 0.0) for t, v in a.items())
    na, nb = math.sqrt(sum(v * v for v in a.values())), math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


def course_text(c: dict) -> list[str]:
    kw = c.get("keywords") or ""
    return tokens(f"{c['title']} {c['title']} {c.get('description', '')} {kw} {DOMAIN_LABEL.get(c['domain'], '')}")


def collaborative_scores(candidates, enrolled_ids, enrollments, min_enrollments) -> dict[int, float]:
    """Similarité cosinus item-item sur la matrice utilisateurs × cours (inscriptions)."""
    if len(enrollments) < min_enrollments or not enrolled_ids:
        return {}
    users_of = defaultdict(set)
    for e in enrollments:
        users_of[e["course_id"]].add(e["user_id"])
    scores = {}
    for c in candidates:
        total = 0.0
        for eid in enrolled_ids:
            a, b = users_of.get(c["id"], set()), users_of.get(eid, set())
            if a and b:
                total += len(a & b) / math.sqrt(len(a) * len(b))
        if total:
            scores[c["id"]] = min(total / len(enrolled_ids), 1.0)
    return scores


def recommend(user_prefs: dict[str, str], courses: list[dict], enrolled: dict[int, bool], domain_avg: dict[str, float],
              enrollments: list[dict], collab_min: int = 20, limit: int = 12) -> list[dict]:
    """
    user_prefs : {domaine: niveau choisi} ; enrolled : {course_id: terminé?} ; domain_avg : moyenne /10 des quiz par domaine.
    Retourne les cours à suivre, du plus pertinent au moins pertinent, chacun avec une raison lisible.
    """
    candidates = [c for c in courses if c["id"] not in enrolled]
    if not candidates:
        return []
    # --- contenu : profil = domaines choisis + cours déjà suivis ---
    profile_tokens = [t for d in user_prefs for t in tokens(DOMAIN_LABEL.get(d, ""))]
    by_id = {c["id"]: c for c in courses}
    for cid in enrolled:
        if cid in by_id:
            profile_tokens += course_text(by_id[cid])
    vecs = tfidf_vectors([profile_tokens] + [course_text(c) for c in candidates])
    content = {c["id"]: cosine(vecs[0], vecs[i + 1]) for i, c in enumerate(candidates)}
    # --- collaboratif ---
    collab = collaborative_scores(candidates, list(enrolled), enrollments, collab_min)

    out = []
    for c in candidates:
        dom, lvl = c["domain"], LEVEL_ORDER[c["level"]]
        pref = user_prefs.get(dom)
        pref_lvl = LEVEL_ORDER.get(pref) if pref else None
        # --- adéquation au profil déclaré (domaine + niveau choisi) ---
        profile = 0.0
        reason, kind = None, "content"
        if pref_lvl is not None:
            profile = 0.5 + (0.5 if lvl == pref_lvl else 0.25 if lvl == pref_lvl + 1 else 0.0)
            reason = f"Correspond à votre niveau {c['level'].lower()} en {DOMAIN_LABEL.get(dom, dom)}" if lvl == pref_lvl else f"Dans votre domaine : {DOMAIN_LABEL.get(dom, dom)}"
            kind = "profile"
        # --- règles pédagogiques selon les résultats ---
        rule = 0.0
        avg = domain_avg.get(dom)
        if avg is not None:
            ref = pref_lvl if pref_lvl is not None else 0
            if avg < LOW:
                if lvl <= ref:
                    rule, reason, kind = 0.5, f"Cours de révision : vos résultats en {DOMAIN_LABEL.get(dom, dom)} ({avg}/10) montrent des notions à consolider", "rule"
                else:
                    rule = -0.4  # trop avancé pour l'instant
            elif avg >= HIGH:
                if lvl > ref:
                    rule, reason, kind = 0.5, f"Excellents résultats en {DOMAIN_LABEL.get(dom, dom)} ({avg}/10) : passez au niveau supérieur", "rule"
                elif lvl < ref:
                    rule = -0.3
        if collab.get(c["id"]) and not (kind == "rule"):
            reason, kind = "Apprécié par des apprenants au profil similaire", "collaborative"
        score = W_CONTENT * content[c["id"]] + W_PROFILE * profile + W_COLLAB * collab.get(c["id"], 0.0) + rule
        out.append({"course": c, "score": round(score, 4), "reason": reason or "Proche des cours que vous avez suivis", "kind": kind})
    out.sort(key=lambda r: r["score"], reverse=True)
    return out[:limit]
