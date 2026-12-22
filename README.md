## Interactive portfolio demo

[**Open the browser-only document search preview**](https://smriti2303.github.io/smriti-portfolio/demos/lab/?project=offline) — uses fictional sample excerpts and deterministic keyword retrieval. It does not run the original Ollama, ChromaDB or FastAPI backend.

**Configuration security:** generate your own token locally. Do not commit real tokens or use example values for a deployed service. Rotate any token previously used in a public repository.

📘 Offline PDF Chatbot — RAG System Using FastAPI, ChromaDB & Ollama
🔒 AI‑Powered, Fully Offline Document Search & Chat System
<p align="center"> <img src="https://img.shields.io/badge/Framework-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" /> <img src="https://img.shields.io/badge/VectorDB-ChromaDB-purple?style=for-the-badge" /> <img src="https://img.shields.io/badge/LLM-Ollama-blue?style=for-the-badge" /> <img src="https://img.shields.io/badge/Mode-Offline-success?style=for-the-badge" /> </p>
📝 Project Overview
The Offline PDF Chatbot is a Retrieval-Augmented Generation (RAG) system that allows users to:

📤 Upload PDF documents

🔍 Extract & chunk text into meaningful segments

🧠 Generate offline embeddings (no internet needed)

🤖 Chat with the PDFs using local Ollama LLMs

📚 Receive page‑level citations for every answer

This system works 100% offline, making it ideal for:

✔ College major/minor projects
✔ Government / enterprise secure environments
✔ Research & academic document analysis
✔ Privacy‑focused deployments

🚀 Key Features
🔍 RAG-Based Question Answering
Extracts raw text from PDFs

Chunks intelligently

Stores embeddings inside ChromaDB

Retrieves relevant chunks

Feeds them into Ollama for LLM-powered answers

📄 PDF Upload & Metadata Storage
Upload multiple PDFs at once

Auto-generate metadata:

page count

file size

ingestion date

tags and summary

🧠 Local Embeddings (Completely Offline)
Uses a lightweight custom embedding generator to avoid GPU, internet, or heavy models.

Embeddings include:

text length

whitespace count

digit count

uppercase count

This ensures ChromaDB works offline, reliably.

🤖 LLM Answering Using Ollama
Supports all Ollama models, including:

mistral:latest

llama3:latest

tinyllama

Any custom model

Handles:

Simple Q&A

Policy analysis

Summary mode

📡 REST API (FastAPI)
Easy integration with any frontend:
React, Vue, HTML, Flutter, etc.

🛠️ Tech Stack
Component	Technology Used
Backend	FastAPI
Vector Database	ChromaDB
LLM Runtime	Ollama
Embedding Engine	Custom Offline Embeddings
PDF Parsing	PyPDF
Frontend (optional)	React / HTML
📁 Project Folder Structure
offline-pdf-chatbot/
│── main.py
│── requirements.txt
│── README.md
│── data/
│   ├── pdfs/
│   ├── chroma/
│   └── docs.json
│── frontend/ (optional)
│── models/ (optional)
⚙️ Installation & Setup
1️⃣ Install Dependencies
pip install -r requirements.txt
2️⃣ Install & Run Ollama
Download Ollama:
🔗 https://ollama.ai/download

Start service:

ollama serve
Pull model:

ollama pull mistral
3️⃣ Start FastAPI Backend
uvicorn main:app --reload --port 8000
Backend:
🔗 http://localhost:8000

API Docs:
🔗 http://localhost:8000/docs

📤 How to Upload PDFs
Send a POST request to:

POST /api/admin/upload
Form Data:

admin_token = "REPLACE_WITH_YOUR_OWN_RANDOM_TOKEN"

files[] = your-file.pdf

Response example:

{
  "message": "Upload complete",
  "docs": [...]
}
💬 How to Ask Questions
POST /api/chat
Example JSON:
{
  "question": "What is the document about?",
  "scope": "all",
  "mode": "simple"
}
Response:
{
  "answer": "...",
  "sources": [
    {
      "pdf_id": "...",
      "pdf_name": "...",
      "pages": [2, 3]
    }
  ]
}
🧪 Chat Modes
Mode	Description
simple	Normal conversational answer
policy	Extracts clauses, rules, penalties
summary	Produces concise bullet summaries
🧹 Data Storage
All files automatically stored inside data/:

data/
│── pdfs/       (uploaded PDFs)
│── chroma/     (vector DB)
│── docs.json   (metadata)
🛠️ Project Highlights
✔ Fully Offline RAG
✔ Zero external API calls
✔ Runs on Windows, Linux, macOS
✔ Multiple PDF support
✔ Page‑level citations
✔ Clean, modular backend

🌱 Future Enhancements
Replace numeric embeddings with real pretrained models

Build advanced frontend UI

Add multi-user admin system

Add semantic search filters

Improve chunking pipeline

👤 Contributor
👩‍💻 Smriti Mahajan

Under the guidance of professors & project mentors.

📜 License
MIT License — open for personal & academic use.
