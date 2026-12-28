import os
import json
import datetime
import re
from typing import Any, Optional
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db, engine, Base
from app.models.db_models import ChatHistory, Startup, Program, Event, Resource, YouTubeResource, Mentor
from app.api import portal_routes
from app.features import (
    autocomplete,
    detect_location,
    related_questions,
)

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="CIEverse AI-Powered Portal")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include portal modules API router
app.include_router(portal_routes.router)

class ChatRequest(BaseModel):
    question: str

class ApiChatRequest(BaseModel):
    message: str

class RelatedQuestionRequest(BaseModel):
    question: str
    answer: str = ""

class ChatHistoryRequest(BaseModel):
    title: str = ""
    messages: list[dict[str, Any]]

@app.get("/")
def home():
    index_path = os.path.join(frontend_path, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"app": "CIEverse", "status": "ready"}

@app.get("/ui/config")
def ui_config():
    from app.features import SUGGESTED_QUESTIONS, LOCATIONS
    return {
        "app_name": "CIEverse",
        "tagline": "Ask Anything About CIE, Get Instant Answers",
        "suggested_questions": SUGGESTED_QUESTIONS,
        "locations": [
            {"key": key, "building_name": value["building_name"]}
            for key, value in LOCATIONS.items()
        ],
    }

@app.get("/autocomplete")
def autocomplete_endpoint(q: str, limit: int = 6):
    return {"suggestions": autocomplete(q, limit)}

@app.get("/api/search")
def api_search_endpoint(q: str, limit: int = 6):
    return {"suggestions": autocomplete(q, limit)}

@app.post("/related-questions")
def related_questions_endpoint(payload: RelatedQuestionRequest):
    return {"related_questions": related_questions(payload.question, payload.answer)}

@app.get("/locations")
def locations_endpoint(q: str = ""):
    from app.features import list_locations
    return {"locations": list_locations(q)}

@app.post("/navigation")
def navigation_endpoint(payload: ChatRequest):
    return {"navigation_card": detect_location(payload.question)}

@app.post("/chat")
def chat(payload: ChatRequest, db: Session = Depends(get_db)):
    return _answer_question(payload.question, db)

@app.post("/api/chat")
def api_chat(payload: ApiChatRequest, db: Session = Depends(get_db)):
    result = _answer_question(payload.message, db)
    return {
        "response": result["answer"],
        "related_questions": result["related_questions"],
        "navigation": _navigation_for_frontend(result["navigation_card"]),
        "recommendations": result.get("recommendations", {})
    }

# --- PERSISTENT CHAT HISTORY ENDPOINTS ---

@app.get("/chat-history")
def chat_history(db: Session = Depends(get_db)):
    sessions = db.query(ChatHistory).order_by(ChatHistory.updated_at.desc()).all()
    result = []
    for s in sessions:
        result.append({
            "id": s.session_id,
            "title": s.title,
            "messages": json.loads(s.messages or "[]"),
            "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat()
        })
    return {"sessions": result}

@app.post("/chat-history")
def create_chat_history(payload: ChatHistoryRequest, db: Session = Depends(get_db)):
    import uuid
    session_id = "session-" + str(uuid.uuid4())[:8]
    title = payload.title or _title_from_messages(payload.messages)
    
    session = ChatHistory(
        session_id=session_id,
        title=title,
        messages=json.dumps(payload.messages)
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    
    return {
        "id": session.session_id,
        "title": session.title,
        "messages": json.loads(session.messages or "[]"),
        "created_at": session.created_at.isoformat(),
        "updated_at": session.updated_at.isoformat()
    }

@app.put("/chat-history/{session_id}")
def replace_chat_history(session_id: str, payload: ChatHistoryRequest, db: Session = Depends(get_db)):
    session = db.query(ChatHistory).filter(ChatHistory.session_id == session_id).first()
    if not session:
        # Create it if it doesn't exist to prevent orphaned sync errors
        session = ChatHistory(
            session_id=session_id,
            title=payload.title or _title_from_messages(payload.messages),
            messages=json.dumps(payload.messages)
        )
        db.add(session)
        db.commit()
        db.refresh(session)
    else:
        session.title = payload.title or _title_from_messages(payload.messages)
        session.messages = json.dumps(payload.messages)
        session.updated_at = datetime.datetime.utcnow()
        db.commit()
        db.refresh(session)
        
    return {
        "id": session.session_id,
        "title": session.title,
        "messages": json.loads(session.messages or "[]"),
        "created_at": session.created_at.isoformat(),
        "updated_at": session.updated_at.isoformat()
    }

@app.delete("/chat-history", status_code=204)
def delete_chat_history(db: Session = Depends(get_db)):
    db.query(ChatHistory).delete()
    db.commit()

@app.delete("/chat-history/{session_id}", status_code=204)
def delete_specific_chat_history(session_id: str, db: Session = Depends(get_db)):
    session = db.query(ChatHistory).filter(ChatHistory.session_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    db.delete(session)
    db.commit()


# --- HELPER FUNCTIONS ---

def _answer_question(raw_question: str, db: Session):
    question = raw_question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question is required")

    normalized_question = question.lower()
    mentor_listing = "mentor" in normalized_question and any(
        phrase in normalized_question
        for phrase in ("who", "list", "names", "name", "which", "mentors")
    )
    application_intent = any(
        phrase in normalized_question
        for phrase in ("apply", "application", "how to join", "how can i join", "get into incubation")
    )
    answer = "" if mentor_listing or application_intent else _rag_answer(question)
    recommendations = get_db_recommendations(question, db)

    if mentor_listing:
        mentors = db.query(Mentor).order_by(Mentor.name).all()
        if mentors:
            answer = "CIE's mentor directory lists:\n" + "\n".join(
                f"- **{mentor.name}** — {mentor.designation}"
                for mentor in mentors
            )
            recommendations["mentors"] = [
                {
                    "id": mentor.id,
                    "name": mentor.name,
                    "designation": mentor.designation,
                    "expertise": mentor.expertise,
                }
                for mentor in mentors[:3]
            ]

    if application_intent:
        programs = db.query(Program).filter(Program.application.isnot(None)).all()
        program_terms = []
        if any(term in normalized_question for term in ("health", "medical", "medtech", "ojas")):
            program_terms.extend(["health", "medical", "medtech", "ojas"])
        if any(term in normalized_question for term in ("deep tech", "deeptech", "robot", "avishkar")):
            program_terms.extend(["deep tech", "deeptech", "robot", "avishkar"])
        if any(term in normalized_question for term in ("social", "impact", "aic", "women")):
            program_terms.extend(["social", "impact", "aic", "women"])
        if any(term in normalized_question for term in ("mobility", "vehicle", "mediatech", "media")):
            program_terms.extend(["mobility", "vehicle", "mediatech", "media"])

        matched_programs = [
            program for program in programs
            if any(
                term in f"{program.name} {program.description} {program.eligibility}".lower()
                for term in program_terms
            )
        ]
        if not matched_programs:
            matched_programs = [
                program for program in programs if program.is_featured
            ]
        if matched_programs:
            answer = "Choose the CIE program that best fits your startup and apply through its official page:\n" + "\n".join(
                f"- **{program.name}** — {program.application}"
                for program in matched_programs[:4]
            )
            answer += "\n\nReview each program's eligibility criteria before applying."
    if not answer:
        answer = _rag_answer(question)
    
    return {
        "answer": answer,
        "related_questions": related_questions(question, answer),
        "navigation_card": detect_location(question),
        "recommendations": recommendations
    }

def _rag_answer(question: str) -> str:
    from app.rag.chatbot import ask_question
    from app.rag.retriever import get_vector_store

    try:
        return ask_question(question)
    except Exception as e:
        print(f"Ollama RAG failed: {e}. Falling back to similarity search.")
        try:
            db_store = get_vector_store()
            results = db_store.similarity_search_with_score(question, k=3)
            for document, score in results:
                if score > 0.65:
                    continue
                answer = _exact_faq_answer(question, document.page_content)
                if answer:
                    return answer
        except Exception as inner_e:
            print(f"Fallback FAISS retrieval failed: {inner_e}")
            return (
                "I couldn't search the local CIE knowledge base. Check that the "
                "FAISS vector index is present and review the backend logs."
            )
        model_name = os.getenv("OLLAMA_MODEL", "qwen2.5:latest")
        return (
            f"I couldn't generate a reliable answer because the local Ollama model "
            f"'{model_name}' is unavailable. Start Ollama and install that model, or "
            "set OLLAMA_MODEL to a model already installed on your system."
        )


def _exact_faq_answer(question: str, content: str) -> str | None:
    if "Question:" not in content or "Answer:" not in content:
        return None

    faq_question, answer = content.split("Answer:", 1)
    faq_question = faq_question.split("Question:", 1)[1]
    stop_words = {
        "what", "who", "where", "when", "why", "how", "does", "is", "are",
        "the", "a", "an", "at", "in", "of", "for", "to", "and", "can", "do",
        "did", "tell", "me", "about",
    }
    query_terms = {
        term for term in re.findall(r"[a-z0-9]+", question.lower())
        if len(term) > 2 and term not in stop_words
    }
    faq_terms = {
        term for term in re.findall(r"[a-z0-9]+", faq_question.lower())
        if len(term) > 2 and term not in stop_words
    }
    if not query_terms or len(query_terms & faq_terms) / len(query_terms) < 0.6:
        return None
    return answer.strip()

def get_db_recommendations(question: str, db: Session) -> dict:
    text = question.lower()
    
    # 1. Detect explicit intents to show specific types of recommendations strictly
    ask_startups = any(w in text for w in ["startup", "company", "companies", "portfolio", "incubated", "founder", "incubatee"])
    ask_programs = any(w in text for w in ["program", "cohort", "accelerator", "incubation", "avishkar", "ojas", "lab32", "apply", "studio"])
    ask_events = any(w in text for w in ["event", "meetup", "bootcamp", "mixer", "summit", "solvathon", "cafe", "register", "calendar", "schedule"])
    ask_resources = any(w in text for w in ["resource", "file", "document", "pdf", "docket", "policy", "download", "template", "canvas"])
    ask_videos = any(w in text for w in ["video", "youtube", "watch", "clip", "playlist", "channel"])
    ask_mentors = any(w in text for w in ["mentor", "advisor", "expert", "loganathan", "radha", "jesrani", "who can help", "connection"])

    # If the user is not looking for a specific category, return empty datasets
    if not (ask_startups or ask_programs or ask_events or ask_resources or ask_videos or ask_mentors):
        return {
            "startups": [],
            "programs": [],
            "events": [],
            "resources": [],
            "youtube_resources": [],
            "mentors": []
        }

    categories = {
        "healthcare": ["health", "medical", "ojas", "dent", "diagnos", "wellness", "clinical", "hospital", "oral", "tooth", "doctor", "care"],
        "ai": ["ai", "artificial intelligence", "ml", "machine learning", "nlp", "vision", "chat", "voice", "conversational", "generative", "genai", "deep learning"],
        "deeptech": ["deep tech", "deeptech", "robot", "sensor", "hardware", "quantum", "photonic", "fusion", "energy", "camera", "drone", "space", "satellite", "cryptography"],
        "social": ["social", "impact", "sustainability", "women", "sdg", "good", "environmental", "waste", "banana", "menstrual"],
        "media": ["media", "video", "audio", "journalism", "metaverse", "xr", "vr", "ar", "game", "music", "content"],
        "mobility": ["mobility", "vehicle", "adas", "road", "safety", "freight", "transport"]
    }
    
    matched_tags = []
    for tag, keywords in categories.items():
        if any(kw in text for kw in keywords):
            matched_tags.append(tag)
            
    query_words = [w.strip("?,.!") for w in text.split() if len(w) > 3]
    
    # 1. Startups recommendations
    startups_list = []
    if ask_startups:
        startups_query = db.query(Startup).filter(Startup.status == "active")
        startups = []
        if matched_tags:
            domain_filters = []
            for tag in matched_tags:
                if tag == "healthcare":
                    domain_filters.extend(["MedTech", "HealthTech", "Oral", "Diagnostics", "Dermatology", "Rehabilitation"])
                elif tag == "ai":
                    domain_filters.extend(["AI", "Conversational", "Intelligence"])
                elif tag == "deeptech":
                    domain_filters.extend(["Deep Tech", "Robotics", "NLP", "Computer Vision", "Hardware", "Cold Fusion", "Defence", "Quantum", "Cryptography", "Cloud"])
                elif tag == "social":
                    domain_filters.extend(["Social", "Sustainability", "FemTech", "Agro"])
                elif tag == "media":
                    domain_filters.extend(["Media", "Audio", "Virtual Production"])
                elif tag == "mobility":
                    domain_filters.extend(["Mobility", "ADAS"])
                    
            for df in domain_filters:
                startups.extend(startups_query.filter(Startup.domain.like(f"%{df}%")).all())
                
        for word in query_words:
            if word not in ["interested", "offer", "program", "startups", "about", "looking"]:
                startups.extend(startups_query.filter(Startup.name.like(f"%{word}%") | Startup.description.like(f"%{word}%")).all())
                
        unique_startups = {s.id: s for s in startups}
        startups_list = list(unique_startups.values())[:3]
    
    # 2. Programs recommendations
    programs_list = []
    if ask_programs:
        programs = []
        programs_all = db.query(Program).all()
        for p in programs_all:
            p_text = f"{p.name} {p.description} {p.eligibility}".lower()
            if any(w in p_text for w in query_words) or any(t in p_text for t in matched_tags):
                programs.append(p)
        if not programs:
            programs = db.query(Program).filter(Program.is_featured == True).limit(2).all()
        unique_programs = {p.id: p for p in programs}
        programs_list = list(unique_programs.values())[:2]
    
    # 3. Events recommendations
    events_list = []
    if ask_events:
        events = []
        events_all = db.query(Event).filter(Event.status == "upcoming").all()
        for e in events_all:
            e_text = f"{e.title} {e.description} {e.tags}".lower()
            if any(w in e_text for w in query_words) or any(t in e_text for t in matched_tags):
                events.append(e)
        if not events:
            events = db.query(Event).filter(Event.status == "upcoming").limit(2).all()
        events_list = events[:2]
    
    # 4. Resources recommendations
    resources_list = []
    if ask_resources:
        resources = []
        resources_all = db.query(Resource).all()
        for r in resources_all:
            r_text = f"{r.title} {r.description} {r.category} {r.tags}".lower()
            if any(w in r_text for w in query_words) or any(t in r_text for t in matched_tags):
                resources.append(r)
        resources_list = resources[:2]
    
    # 5. YouTube video recommendations
    videos_list = []
    if ask_videos:
        videos = []
        videos_all = db.query(YouTubeResource).all()
        for v in videos_all:
            v_text = f"{v.title} {v.description} {v.tags}".lower()
            if any(w in v_text for w in query_words) or any(t in v_text for t in matched_tags):
                videos.append(v)
        videos_list = videos[:2]
    
    # 6. Mentors recommendations
    mentors_list = []
    if ask_mentors:
        mentors = []
        mentors_all = db.query(Mentor).all()
        for m in mentors_all:
            m_text = f"{m.name} {m.designation} {m.expertise}".lower()
            if any(w in m_text for w in query_words) or any(t in m_text for t in matched_tags):
                mentors.append(m)
        if not mentors and any(term in text for term in ("who", "list", "names", "mentor")):
            mentors = sorted(mentors_all, key=lambda mentor: mentor.name)
        mentors_list = mentors[:2]
    
    return {
        "startups": [{"id": s.id, "name": s.name, "domain": s.domain, "logo": s.logo} for s in startups_list],
        "programs": [{"id": p.id, "name": p.name, "description": p.description} for p in programs_list],
        "events": [{"id": e.id, "title": e.title, "date": e.date, "venue": e.venue} for e in events_list],
        "resources": [{"id": r.id, "title": r.title, "category": r.category, "file_path": r.file_path} for r in resources_list],
        "youtube_resources": [{"id": v.id, "title": v.title, "youtube_url": v.youtube_url} for v in videos_list],
        "mentors": [{"id": m.id, "name": m.name, "designation": m.designation, "expertise": m.expertise} for m in mentors_list]
    }

def _navigation_for_frontend(card: dict[str, Any] | None):
    if not card:
        return None

    return {
        "name": card["building_name"],
        "building_name": card["building_name"],
        "address": card["address"],
        "landmark": card["landmark"],
        "maps_url": card["maps_url"],
        "embed_url": card["embed_url"],
        "coordinates": _location_coordinates(card.get("key", "")),
    }

def _location_coordinates(location_key: str):
    coordinates = {
        "cie-building": [17.4455, 78.3498],
        "library": [17.4450, 78.3492],
        "hostel": [17.4471, 78.3485],
        "parking": [17.4443, 78.3502],
        "auditorium": [17.4458, 78.3490],
        "innovation-center": [17.4455, 78.3498],
    }
    return coordinates.get(location_key, [17.4455, 78.3498])

def _title_from_messages(messages: list[dict[str, Any]]) -> str:
    for message in messages:
        if message.get("role") == "user" and message.get("content"):
            return str(message["content"])[:56]
    return "Untitled Chat"

current_dir = os.path.dirname(os.path.abspath(__file__))
frontend_path = os.path.abspath(os.path.join(current_dir, "../../frontend"))

if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="static")
else:
    print(f"Warning: Static frontend directory not found at {frontend_path}")
