📘 Offline PDF Chatbot — RAG System Using FastAPI, ChromaDB & Ollama
AI-Powered Search & Chat Over Government / Academic PDFs — Fully Offline
📝 Project Overview
The Offline PDF Chatbot is a Retrieval-Augmented Generation (RAG) system that allows users to:

Upload PDF documents

Automatically extract, chunk & index text

Generate embeddings without internet

Chat with the documents using Ollama LLMs (e.g., Mistral, Llama3)

Receive answers with page-level citations

This project runs 100% locally, making it suitable for:

✅ College major/minor projects
✅ Government/enterprise offline environments
✅ Research document assistants
✅ Privacy‑first document analysis

🚀 Key Features
🔍 RAG-Based Question Answering
Extracts text from PDFs

Breaks content into context-aware chunks

Stores them in ChromaDB

Fetches relevant chunks & feeds them to Ollama for answering

📄 PDF Upload & Storage
Supports multiple PDFs

Stores metadata (pages, size, tags, summary, etc.)

Assigns unique document IDs

🧠 Local Embeddings (No Internet Required)
Uses a custom numeric embedding generator (lightweight & offline), allowing ChromaDB to function even without GPU or heavy models.

🤖 LLM Answering Using Ollama
Supports:

mistral:latest

llama3:latest

Any Ollama-compatible model

📡 REST API Endpoints
Built using FastAPI, enabling easy frontend integration.

🏗️ Tech Stack
Component	Technology
Backend	FastAPI
Vector Database	ChromaDB
LLM Runtime	Ollama
Embedding Generator	Custom offline embeddings
PDF Processing	PyPDF
Frontend (Optional)	React / HTML / Anything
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
1. Install Dependencies
pip install -r requirements.txt
2. Install & Run Ollama
Download Ollama →
https://ollama.ai/download

Start Ollama service:

ollama serve
Pull Mistral model:

ollama pull mistral
3. Start FastAPI Backend
uvicorn main:app --reload --port 8000
Backend will run at:

🔗 http://localhost:8000
Docs at:
🔗 http://localhost:8000/docs

📤 How to Upload PDFs
Send a POST request:

POST /api/admin/upload

Form Data:

admin_token = supersecureadmintoken

files[] = yourpdf.pdf

If successful:

{
  "message": "Upload complete",
  "docs": [...metadata...]
}
💬 How to Ask Questions
POST /api/chat

Body:

{
  "question": "What is the document about?",
  "scope": "all",
  "mode": "simple"
}
Chatbot returns:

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
🧪 Modes
Mode	Description
simple	Normal answers
policy	Clause-focused, government-style
summary	Short bullet summaries
🧹 Data Directory
All stored automatically inside:

data/
│── pdfs/       (original PDFs)
│── chroma/     (vector DB)
│── docs.json   (metadata)
🛠️ Project Highlights
✔ Offline RAG
✔ Zero external API calls
✔ Works on Windows, Linux, macOS
✔ Supports multiple PDFs
✔ Gives citations with pages
🧑‍💻 Future Enhancements
Replace numeric embeddings with real embedding model (e.g., nomic-embed-text)

Add a fancy web UI

Multi-user role-based admin panel

Advanced search filters

📜 License
MIT License – Free to use, modify & distribute.

💡 Contributors
👤 Smriti Mahajan
👤 Team Members
🤝 Guided by Professors & Project Mentors

