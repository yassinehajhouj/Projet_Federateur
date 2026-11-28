"""Extraction de texte (PDF, DOCX, PPTX, TXT) -> liste de (page, texte)."""
import io
import os


def extract_pages(filename: str, data: bytes) -> list[tuple[int, str]]:
    ext = os.path.splitext(filename)[1].lower()
    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        return [(i + 1, (p.extract_text() or "")) for i, p in enumerate(reader.pages)]
    if ext == ".docx":
        from docx import Document

        doc = Document(io.BytesIO(data))
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                parts.append(" | ".join(c.text.strip() for c in row.cells))
        return [(1, "\n".join(parts))]
    if ext == ".pptx":
        from pptx import Presentation

        prs = Presentation(io.BytesIO(data))
        pages = []
        for i, slide in enumerate(prs.slides, start=1):
            texts = [sh.text_frame.text for sh in slide.shapes if getattr(sh, "has_text_frame", False) and sh.text_frame.text.strip()]
            pages.append((i, "\n".join(texts)))
        return pages
    if ext == ".txt":
        return [(1, data.decode("utf-8", errors="replace"))]
    raise ValueError(f"Format non supporté : {ext}")


def chunk_pages(pages: list[tuple[int, str]], size: int = 1000, overlap: int = 150) -> list[dict]:
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    splitter = RecursiveCharacterTextSplitter(chunk_size=size, chunk_overlap=overlap)
    chunks = []
    for page, text in pages:
        for piece in splitter.split_text(text.strip()):
            if piece.strip():
                chunks.append({"page": page, "text": piece})
    return chunks
