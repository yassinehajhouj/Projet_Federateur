import os
import io
import re
import math
from typing import List, Dict, Any, Tuple
from pypdf import PdfReader
import docx
from app.services.ollama_service import ollama_service

class RAGService:
    def extract_text_from_file(self, file_bytes: bytes, filename: str) -> str:
        ext = filename.lower().split('.')[-1]
        text = ""
        try:
            if ext == "pdf":
                reader = PdfReader(io.BytesIO(file_bytes))
                for page in reader.pages:
                    extracted = page.extract_text()
                    if extracted:
                        text += extracted + "\n"
            elif ext in ["docx", "doc"]:
                doc = docx.Document(io.BytesIO(file_bytes))
                for para in doc.paragraphs:
                    if para.text:
                        text += para.text + "\n"
            else:
                # text, markdown, etc.
                text = file_bytes.decode("utf-8", errors="ignore")
        except Exception as e:
            print(f"[RAGService] Error extracting from {filename}: {e}")
            try:
                text = file_bytes.decode("utf-8", errors="ignore")
            except Exception:
                text = ""

        # Normalize whitespace
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    def chunk_text(self, text: str, chunk_size: int = 800, overlap: int = 150) -> List[str]:
        if not text:
            return []
        
        # Split on paragraph or sentence boundaries
        paragraphs = text.split("\n\n")
        chunks = []
        current_chunk = ""

        for p in paragraphs:
            p = p.strip()
            if not p:
                continue
            if len(current_chunk) + len(p) <= chunk_size:
                current_chunk += ("\n\n" if current_chunk else "") + p
            else:
                if current_chunk:
                    chunks.append(current_chunk)
                # If paragraph itself is larger than chunk_size, split by sentences
                if len(p) > chunk_size:
                    sentences = re.split(r'(?<=[.!?])\s+', p)
                    sub_chunk = ""
                    for s in sentences:
                        if len(sub_chunk) + len(s) <= chunk_size:
                            sub_chunk += (" " if sub_chunk else "") + s
                        else:
                            if sub_chunk:
                                chunks.append(sub_chunk)
                            sub_chunk = s
                    if sub_chunk:
                        current_chunk = sub_chunk
                else:
                    current_chunk = p

        if current_chunk:
            chunks.append(current_chunk)

        # Fallback if no clean chunks were produced
        if not chunks and text:
            chunks = [text[i:i+chunk_size] for i in range(0, len(text), chunk_size - overlap)]

        return chunks

    def cosine_similarity(self, vec_a: List[float], vec_b: List[float]) -> float:
        if not vec_a or not vec_b or len(vec_a) != len(vec_b):
            return 0.0
        dot = sum(a * b for a, b in zip(vec_a, vec_b))
        norm_a = math.sqrt(sum(a * a for a in vec_a))
        norm_b = math.sqrt(sum(b * b for b in vec_b))
        if norm_a == 0.0 or norm_b == 0.0:
            return 0.0
        return dot / (norm_a * norm_b)

    def retrieve_relevant_chunks(self, query: str, chunks: List[str], top_k: int = 3) -> List[str]:
        if not chunks:
            return []
        if len(chunks) <= top_k:
            return chunks

        query_lower = query.lower()
        query_words = set(re.findall(r"\w+", query_lower))

        # Hybrid search: combination of embedding similarity + lexical keyword overlap
        scores = []
        query_vec = ollama_service.get_embeddings(query)

        for i, chunk in enumerate(chunks):
            # Keyword score
            chunk_words = set(re.findall(r"\w+", chunk.lower()))
            overlap = len(query_words.intersection(chunk_words))
            lexical_score = overlap / (len(query_words) or 1)

            # Vector score
            chunk_vec = ollama_service.get_embeddings(chunk[:1000])
            vec_score = self.cosine_similarity(query_vec, chunk_vec)

            # Combined score
            final_score = (0.6 * vec_score) + (0.4 * lexical_score)
            scores.append((final_score, chunk))

        scores.sort(key=lambda x: x[0], reverse=True)
        return [chunk for score, chunk in scores[:top_k]]

rag_service = RAGService()
