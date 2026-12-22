import os
import json
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any

from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import httpx
import chromadb
from chromadb.config import Settings
from pypdf import PdfReader

# ========================================================
#  SINGLE-FOLDER PROJECT PATHS
#  data/ lives next to main.py
# ========================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
PDF_DIR = os.path.join(DATA_DIR, "pdfs")
CHROMA_DIR = os.path.join(DATA_DIR, "chroma")
DOCS_META_PATH = os.path.join(DATA_DIR, "docs.json")

os.makedirs(PDF_DIR, exist_ok=True)
os.makedirs(CHROMA_DIR, exist_ok=True)

# ========================================================
# Offline Model Settings (Ollama) - USED ONLY FOR CHAT
# ========================================================

OLLAMA_BASE_URL = "http://localhost:11434"
# use a small, fast model to avoid 5-minute timeouts
OLLAMA_LLM_MODEL = "tinyllama:latest"  # you already have this

# Simple admin token (change in real use!)
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "")

# ========================================================
# Vector DB Initialization (Chroma)
# ========================================================

chroma_client = chromadb.PersistentClient(
    path=CHROMA_DIR,
    settings=Settings(anonymized_telemetry=False),
)

collection = chroma_client.get_or_create_collection(
    name="pdf_chunks",
    metadata={"hnsw:space": "cosine"},
)

# ========================================================
# FastAPI Setup
# ========================================================

app = FastAPI(title="Offline Gov PDF Chatbot Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========================================================
# Schemas
# ========================================================

class ChatRequest(BaseModel):
    question: str
    scope: str = "all"                # "all" | "selected"
    selected_pdf_id: Optional[str] = None
    mode: str = "simple"              # "simple" | "policy" | "summary"


class ChatSource(BaseModel):
    pdf_id: str
    pdf_name: str
    pages: List[int]


class ChatResponse(BaseModel):
    answer: str
    sources: List[ChatSource]


class DocMeta(BaseModel):
    id: str
    title: str
    department: str
    year: int
    tags: List[str]
    pages: int
    sizeMB: float
    lastUpdated: str       # ISO date string
    summary: str

# ========================================================
# Admin Auth
# ========================================================

def require_admin(token: str = Form(..., alias="admin_token")):
    if not ADMIN_TOKEN or not __import__('hmac').compare_digest(token, ADMIN_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid admin token")
    return True

# ========================================================
# Metadata Utilities
# ========================================================

def load_docs_meta() -> List[Dict[str, Any]]:
    if not os.path.exists(DOCS_META_PATH):
        return []
    try:
        with open(DOCS_META_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def save_docs_meta(docs: List[Dict[str, Any]]) -> None:
    with open(DOCS_META_PATH, "w", encoding="utf-8") as f:
        json.dump(docs, f, ensure_ascii=False, indent=2)


def add_doc_meta(meta: Dict[str, Any]) -> None:
    docs = load_docs_meta()
    docs.append(meta)
    save_docs_meta(docs)

# ========================================================
# PDF Processing + Chunking
# ========================================================

def extract_pdf_text(pdf_path: str) -> List[Dict[str, Any]]:
    """
    Return list of {page: int, text: str}
    """
    reader = PdfReader(pdf_path)
    pages: List[Dict[str, Any]] = []
    for i, p in enumerate(reader.pages):
        try:
            text = p.extract_text() or ""
        except Exception:
            text = ""
        pages.append({"page": i + 1, "text": text})
    return pages


def chunk_pages(
    pages: List[Dict[str, Any]],
    max_chars: int = 900,  # slightly smaller chunks to lighten the model load
    overlap: int = 150,
) -> List[Dict[str, Any]]:
    """
    Chunk across pages using character count with optional overlap.
    Returns list of {chunk_id, text, pages}
    """
    chunks: List[Dict[str, Any]] = []
    cur_text = ""
    cur_pages: List[int] = []

    for entry in pages:
        page_num = entry["page"]
        text = entry["text"] or ""
        for para in text.split("\n"):
            para = para.strip()
            if not para:
                continue

            if len(cur_text) + len(para) > max_chars:
                if cur_text:
                    chunk_id = str(uuid.uuid4())
                    chunks.append(
                        {
                            "chunk_id": chunk_id,
                            "text": cur_text,
                            "pages": cur_pages.copy(),
                        }
                    )

                # start new chunk with overlap tail + this paragraph
                if overlap > 0 and len(cur_text) > overlap:
                    tail = cur_text[-overlap:]
                    cur_text = tail + "\n" + para
                else:
                    cur_text = para
                cur_pages = [page_num]
            else:
                cur_text = para if not cur_text else (cur_text + "\n" + para)
                if page_num not in cur_pages:
                    cur_pages.append(page_num)

    if cur_text:
        chunk_id = str(uuid.uuid4())
        chunks.append(
            {
                "chunk_id": chunk_id,
                "text": cur_text,
                "pages": cur_pages.copy(),
            }
        )

    return chunks

# ========================================================
# LOCAL EMBEDDINGS (NO OLLAMA)
# ========================================================

def embed_texts(texts: List[str]) -> List[List[float]]:
    """
    Simple numeric "embedding" without calling Ollama.

    This is NOT semantically powerful, but it's:
    - 100% offline
    - deterministic
    - enough for demo & getting the pipeline working

    Vector: [length, spaces, digits, uppercase]
    """
    embeddings: List[List[float]] = []
    for t in texts:
        if t is None:
            t = ""
        length = float(len(t))
        spaces = float(t.count(" "))
        digits = float(sum(ch.isdigit() for ch in t))
        uppers = float(sum(ch.isupper() for ch in t))
        embeddings.append([length, spaces, digits, uppers])
    return embeddings

# ========================================================
# Ollama Chat (ONLY FOR ANSWERS)
# ========================================================

async def generate_answer(
    question: str,
    context_chunks: List[str],
    mode: str,
) -> str:
    """
    Call Ollama /api/chat with RAG-style prompt.

    We:
    - limit context length for speed
    - limit num_predict so tinyllama replies quickly
    """
    system_msg = (
        "You are an offline government-document assistant. "
        "Answer ONLY from the provided PDF text. If the answer cannot be found, say you don't know."
    )
    if mode == "policy":
        system_msg += " Focus on clauses, penalties, obligations, and policy wording."
    elif mode == "summary":
        system_msg += " Provide a concise summary in bullet points."

    # Limit total context length (characters) to avoid huge prompts
    max_context_chars = 4000
    limited_chunks: List[str] = []
    used = 0
    for c in context_chunks:
        c = c or ""
        if used + len(c) > max_context_chars:
            break
        limited_chunks.append(c)
        used += len(c)

    context_text = "".join(f"[Chunk]\n{c}\n\n" for c in limited_chunks)

    payload = {
        "model": OLLAMA_LLM_MODEL,
        "messages": [
            {"role": "system", "content": system_msg},
            {
                "role": "user",
                "content": f"Question:\n{question}\n\nUse ONLY this context:\n{context_text}",
            },
        ],
        "stream": False,
        "options": {
            "num_predict": 256,   # cap answer length so it finishes quickly
            "temperature": 0.2,
        },
    }

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:  # 2 minutes max
            resp = await client.post(f"{OLLAMA_BASE_URL}/api/chat", json=payload)
            resp.raise_for_status()
            data = resp.json()
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Model took too long to respond. Try a shorter question or narrower scope.",
        )

    if "message" in data and "content" in data["message"]:
        return data["message"]["content"]
    return data.get("content", "No answer.")

# ========================================================
# Ingestion
# ========================================================

async def ingest_pdf(path: str, filename: str) -> Dict[str, Any]:
    """
    Extract text, chunk, embed (locally), and store in Chroma.
    Store document metadata in docs.json
    """
    pages = extract_pdf_text(path)
    chunks = chunk_pages(pages)

    if not chunks:
        raise RuntimeError("No text extracted from PDF for ingestion.")

    texts = [c["text"] for c in chunks]
    embeddings = embed_texts(texts)

    doc_id = str(uuid.uuid4())
    size_mb = round(os.path.getsize(path) / (1024 * 1024), 1)
    today = datetime.now().strftime("%Y-%m-%d")

    meta: Dict[str, Any] = {
        "id": doc_id,
        "title": filename,
        "department": "General",   # you can make this configurable later
        "year": datetime.now().year,
        "tags": ["Admin", "Uploaded"],
        "pages": len(pages),
        "sizeMB": size_mb,
        "lastUpdated": today,
        "summary": "Document ingested. Summary can be generated later.",
    }

    ids: List[str] = []
    docs: List[str] = []
    metas: List[Dict[str, Any]] = []

    for chunk, embed in zip(chunks, embeddings):
        ids.append(chunk["chunk_id"])
        docs.append(chunk["text"])

        # Chroma metadata cannot contain lists, so store pages as CSV string
        pages_str = ",".join(str(p) for p in chunk["pages"])

        metas.append(
            {
                "doc_id": doc_id,
                "doc_title": filename,
                "pages": pages_str,
            }
        )

    collection.add(
        ids=ids,
        documents=docs,
        metadatas=metas,
        embeddings=embeddings,
    )

    add_doc_meta(meta)
    return meta

# ========================================================
# API Endpoints
# ========================================================

@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/docs", response_model=List[DocMeta])
async def docs():
    return load_docs_meta()


@app.post("/api/admin/upload")
async def upload(
    admin_ok: bool = Depends(require_admin),
    files: List[UploadFile] = File(...),
):
    if not files:
        raise HTTPException(status_code=400, detail="No files uploaded")

    results: List[Dict[str, Any]] = []

    for f in files:
        if not f.filename.lower().endswith(".pdf"):
            # skip non-PDF silently; you can raise if you want
            continue

        content = await f.read()
        safe_name = f"{uuid.uuid4()}_{f.filename}"
        path = os.path.join(PDF_DIR, safe_name)

        with open(path, "wb") as out:
            out.write(content)

        meta = await ingest_pdf(path, f.filename)
        results.append(meta)

    if not results:
        raise HTTPException(
            status_code=400,
            detail="No valid PDF files were uploaded or ingested.",
        )

    return {"message": "Upload complete", "docs": results}


@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question is empty")

    docs_meta = load_docs_meta()
    if not docs_meta:
        raise HTTPException(status_code=400, detail="No documents ingested yet")

    where: Optional[Dict[str, Any]] = None
    if req.scope == "selected":
        if not req.selected_pdf_id:
            raise HTTPException(
                status_code=400,
                detail="selected_pdf_id is required when scope='selected'",
            )
        where = {"doc_id": req.selected_pdf_id}

    # Use our local embeddings for the query as well
    query_embs = embed_texts([req.question])

    try:
        res = collection.query(
            query_embeddings=query_embs,
            n_results=3,  # fewer chunks → faster LLM call
            where=where,
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error querying vector store: {e}",
        )

    docs = res.get("documents", [[]])[0]
    metas = res.get("metadatas", [[]])[0]

    if not docs:
        return ChatResponse(answer="No relevant content found.", sources=[])

    answer = await generate_answer(req.question, docs, req.mode)

    # Build sources from metadata
    source_map: Dict[str, Dict[str, Any]] = {}
    for md in metas:
        doc_id = md.get("doc_id")
        if not doc_id:
            continue

        if doc_id not in source_map:
            source_map[doc_id] = {
                "pdf_id": doc_id,
                "pdf_name": md.get("doc_title", "Unknown document"),
                "pages": [],
            }

        # pages stored as CSV string like "1,2,3"
        pages_raw = md.get("pages", "")
        if isinstance(pages_raw, str):
            try:
                page_list = [
                    int(x)
                    for x in pages_raw.split(",")
                    if x.strip().isdigit()
                ]
            except Exception:
                page_list = []
        else:
            page_list = []

        for p in page_list:
            if p not in source_map[doc_id]["pages"]:
                source_map[doc_id]["pages"].append(p)

    sources = [ChatSource(**value) for value in source_map.values()]

    return ChatResponse(answer=answer, sources=sources)

# ========================================================
# Run using:
# uvicorn main:app --reload --port 8000
# ========================================================
