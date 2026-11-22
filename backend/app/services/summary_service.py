import re
from app.services.ollama_service import ollama_service

class SummaryService:
    def generate_summary(self, document_text: str, target_pages: int = 1, doc_name: str = "Document") -> str:
        # Approximate word target: ~300-400 words per page
        target_words = max(250, target_pages * 350)
        context = document_text[:5000] if len(document_text) > 5000 else document_text

        prompt = f"""Tu es un professeur universitaire de haut niveau. Rédige un résumé pédagogique complet, clair, bien structuré et rigoureux du document fourni ci-dessous.

Exigences :
- Longueur cible : environ {target_words} mots (correspondant à {target_pages} page(s) de synthèse).
- Format Markdown avec les sections suivantes :
  # Synthèse globale : {doc_name}
  ## 1. Introduction et Problématique
  ## 2. Notions et Principes Fondamentaux
  ## 3. Analyse Détaillée des Notions Clés (avec puces claires et exemples)
  ## 4. Points de Vigilance et Bonnes Pratiques
  ## 5. Conclusion et Mémorisation Essentielle

Veille à conserver la précision scientifique et technique des concepts.

DOCUMENT :
\"\"\"
{context}
\"\"\"
"""
        system = "Tu es un expert en synthèse documentaire et pédagogie active. Rédige en français soigné au format Markdown."

        try:
            summary = ollama_service.generate(prompt=prompt, system=system, temperature=0.3)
            if len(summary.strip()) > 100:
                return summary.strip()
        except Exception as e:
            print(f"[SummaryService] Ollama generation failed: {e}, using heuristic summarizer")

        return self._generate_heuristic_summary(context, target_pages, doc_name)

    def _generate_heuristic_summary(self, text: str, target_pages: int, doc_name: str) -> str:
        paragraphs = [p.strip() for p in text.split("\n\n") if len(p.strip()) > 40]
        if not paragraphs:
            paragraphs = [text[:300]] if text else ["Contenu pédagogique général."]

        intro = paragraphs[0] if len(paragraphs) > 0 else "Ce document aborde les concepts essentiels."
        body_parts = paragraphs[1:5] if len(paragraphs) > 1 else paragraphs

        bullet_points = []
        for i, bp in enumerate(body_parts, 1):
            sentences = bp.split(".")
            first_sent = sentences[0].strip() if sentences else bp[:80]
            bullet_points.append(f"- **Point Clé {i}** : {first_sent}.")

        bullets_str = "\n".join(bullet_points)

        summary_md = f"""# 📄 Synthèse Pédagogique : {doc_name}

> Synthèse calibrée pour **{target_pages} page(s)** d'étude et de révision rapide.

---

## 🎯 1. Introduction & Contexte
{intro}

---

## 💡 2. Notions et Principes Fondamentaux
Le document met en lumière plusieurs axes majeurs nécessaires à la maîtrise du sujet :
{bullets_str}

---

## 🔍 3. Approfondissement & Méthodologie
L'apprentissage efficace de ces notions repose sur :
1. **Compréhension théorique** : Assimiler les définitions et la terminologie spécialisée.
2. **Mise en pratique** : Exécuter les commandes, exercices ou études de cas associés.
3. **Validation des acquis** : Se tester régulièrement via les quiz et exercices recommandés.

---

## 📌 4. À Retenir Absolument (Points d'Attention)
- Identifier les pièges fréquents et vérifier systématiquement les prérequis.
- Structurer sa démarche pour garantir reproductibilité et rigueur.
- Ne pas hésiter à s'exercer sur des contextes variés pour consolider les automatismes.

---

## 🏁 5. Conclusion
Cette synthèse offre une vision consolidée du cours. Elle constitue un socle solide pour aborder les évaluations et les projets pratiques.
"""
        return summary_md

summary_service = SummaryService()
