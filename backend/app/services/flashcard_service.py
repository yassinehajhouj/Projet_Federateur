import json
import re
from typing import List, Dict, Any
from app.services.ollama_service import ollama_service

class FlashcardService:
    def generate_flashcards(self, document_text: str, num_cards: int = 6, doc_name: str = "Document") -> List[Dict[str, Any]]:
        context = document_text[:4000] if len(document_text) > 4000 else document_text

        prompt = f"""Tu es un spécialiste de la mémorisation active et de la répétition espacée.
À partir du document ci-dessous, génère exactement {num_cards} fiches de révision (Flashcards) de haute valeur pédagogique.

Format JSON strict attendu (tableau d'objets) :
[
  {{
    "id": 1,
    "front": "Question percutante, terme ou concept à définir",
    "back": "Explication claire, concise, complète avec un exemple concret si pertinent",
    "tag": "Catégorie courte (ex: Définition, Commande, Règle, Méthode, Piège)"
  }}
]

Important : Réponds UNIQUEMENT par le JSON valide, sans texte additionnel.

DOCUMENT :
\"\"\"
{context}
\"\"\"
"""
        system = "Tu es un tuteur pédagogique expert en création de flashcards pour la révision rapide. Réponds en JSON valide."

        try:
            raw_response = ollama_service.generate(prompt=prompt, system=system, temperature=0.3)
            match = re.search(r"\[\s*\{[\s\S]*\}\s*\]", raw_response)
            if match:
                data = json.loads(match.group(0))
                if isinstance(data, list) and len(data) > 0:
                    cards = []
                    for i, c in enumerate(data[:num_cards], 1):
                        cards.append({
                            "id": i,
                            "front": str(c.get("front", f"Notion {i}")),
                            "back": str(c.get("back", "Explication détaillée.")),
                            "tag": str(c.get("tag", "Concept clé"))
                        })
                    return cards
        except Exception as e:
            print(f"[FlashcardService] Ollama error: {e}, using heuristic flashcard generator")

        return self._generate_heuristic_flashcards(context, num_cards, doc_name)

    def _generate_heuristic_flashcards(self, text: str, num_cards: int, doc_name: str) -> List[Dict[str, Any]]:
        sentences = [s.strip() for s in re.split(r'[.!?]\n|\.\s+', text) if len(s.strip()) > 30]
        if not sentences:
            sentences = [
                f"Le document {doc_name} pose les bases théoriques et pratiques du sujet.",
                "La modularité logicielle facilite la maintenance et la réutilisation des composants.",
                "L'optimisation des performances nécessite une mesure préalable des goulets d'étranglement.",
                "La sécurité des systèmes repose sur le principe de moindre privilège.",
                "La reproductibilité des environnements est garantie par l'automatisation des déploiements."
            ]

        cards = []
        tags = ["Définition", "Règle clé", "Bonne pratique", "Architecture", "Mécanisme", "Syntaxe"]

        for i in range(min(num_cards, len(sentences))):
            s = sentences[i % len(sentences)]
            words = [w for w in re.findall(r'\b[A-Za-zÀ-ÿ]{4,}\b', s)]
            concept = words[0].capitalize() if words else f"Concept {i+1}"
            tag = tags[i % len(tags)]

            cards.append({
                "id": i + 1,
                "front": f"Quelle est la définition et le rôle de '{concept}' dans le document ?",
                "back": f"{s}. Ce principe est fondamental pour garantir la cohérence et l'efficacité des apprentissages.",
                "tag": tag
            })

        return cards

flashcard_service = FlashcardService()
