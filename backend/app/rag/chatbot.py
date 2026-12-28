import os
from langchain_ollama import ChatOllama
from app.rag.retriever import get_vector_store

# Load Prompt Files

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROMPTS_DIR = os.path.join(BASE_DIR, "..", "prompts")

with open(os.path.join(PROMPTS_DIR, "system_prompt.txt"), "r", encoding="utf-8") as f:
    system_prompt = f.read()

with open(os.path.join(PROMPTS_DIR, "rag_prompt.txt"), "r", encoding="utf-8") as f:
    rag_prompt = f.read()

# Load Ollama Model


model_name = os.getenv("OLLAMA_MODEL", "qwen2.5:latest")

llm = ChatOllama(
    model=model_name,
    temperature=0
)


GREETING_RESPONSES = {
    "hi": "Hello! I can help you explore CIE programs, startups, mentors, events, resources, and campus locations.",
    "hello": "Hello! I can help you explore CIE programs, startups, mentors, events, resources, and campus locations.",
    "hey": "Hi! What would you like to know about CIE, IIIT Hyderabad?",
    "good morning": "Good morning! How can I help you explore CIE today?",
    "good afternoon": "Good afternoon! How can I help you explore CIE today?",
    "good evening": "Good evening! How can I help you explore CIE today?",
    "thanks": "You're welcome! Let me know if you have another CIE-related question.",
    "thank you": "You're welcome! Let me know if you have another CIE-related question.",
    "bye": "Goodbye! Feel free to return whenever you need help with CIE.",
}


def _is_clarification_needed(question: str) -> bool:
    normalized = question.lower().strip()
    if not normalized:
        return True
    if len(normalized) < 2:
        return True
    if not any(character.isalpha() for character in normalized):
        return True
    if normalized in {"hm", "hmm", "ok", "okay", "huh", "??", "?"}:
        return True
    return False


def _is_cie_question(question: str) -> bool:
    allowed_terms = (
        "cie", "iiit", "hyderabad", "incubat", "startup", "founder",
        "entrepreneur", "mentor", "faculty", "advisor", "program",
        "cohort", "accelerator", "avishkar", "ojas", "lab32",
        "medtech", "deeptech", "deep tech", "mobility", "mediatech",
        "media tech", "fund", "funding", "seed", "grant", "investment",
        "event", "bootcamp", "meetup", "hackathon", "workshop", "summit",
        "conference", "cafe", "venue", "library", "hostel", "parking",
        "campus", "auditorium", "building", "location", "located",
        "where", "address", "reach", "direction", "map", "resource",
        "document", "policy", "canvas", "pitch", "video", "youtube",
        "corporate", "innovation", "research", "student", "apply",
        "application", "eligibility", "portfolio", "social impact",
        "artificial intelligence", "ai", "machine learning", "robot",
        "health", "healthcare", "drone", "hardware", "iot",
    )
    normalized = question.lower()
    return any(term in normalized for term in allowed_terms)


def _location_answer(question: str) -> str | None:
    normalized = question.lower()
    location_intent = any(
        term in normalized
        for term in ("where", "located", "location", "reach", "direction", "address", "map")
    )
    if not location_intent:
        return None

    locations = (
        ("library", "IIIT Hyderabad Library", "The library is inside the IIIT Hyderabad campus in the academic zone."),
        ("cie building", "CIE Building", "The CIE Building is inside the IIIT Hyderabad campus in Gachibowli, Hyderabad."),
        ("hostel", "IIIT Hyderabad Hostels", "The hostels are in the residential zone inside the IIIT Hyderabad campus."),
        ("parking", "IIIT Hyderabad Parking", "Visitor parking is near the campus entrance; follow campus parking directions."),
        ("auditorium", "IIIT Hyderabad Auditorium", "The auditorium is in the academic and event area inside the IIIT Hyderabad campus."),
    )
    for alias, name, answer in locations:
        if alias in normalized:
            return f"{answer} The navigation card provides the address and Google Maps link."
    if "cie" in normalized or "innovation center" in normalized:
        return "CIE is located inside the IIIT Hyderabad campus in Gachibowli, Hyderabad. The navigation card provides the address and Google Maps link."
    return None


# Load FAISS Vector Store

db = get_vector_store()

# Main Chat Function

def ask_question(question):

    question = question.strip()

    normalized = question.lower()
    if normalized in GREETING_RESPONSES:
        return GREETING_RESPONSES[normalized]

    if _is_clarification_needed(question):
        return "Please enter a clear question about CIE, IIIT Hyderabad, startups, programs, mentors, events, or campus locations."

    if not _is_cie_question(question):
        return "I can answer questions about CIE IIIT Hyderabad, including incubation programs, startups, mentors, events, resources, and campus locations. Please ask a CIE-related question."

    location_answer = _location_answer(question)
    if location_answer:
        return location_answer

    # Retrieve documents with similarity scores
    results = db.similarity_search_with_score(question, k=3)

    # Avoid answering CIE-specific questions from model memory when retrieval fails.
    if not results:
        return "I couldn't find relevant information in the CIE knowledge base for that question."

    # Lower score = better match
    best_score = results[0][1]

    # Do not let the model guess when the retrieved CIE context is unrelated.
    if best_score > 1.2:
        return "I couldn't find relevant information in the CIE knowledge base for that question."

    context_parts = []
    remaining_chars = 6000
    for document, _ in results:
        source = document.metadata.get("source", "CIE knowledge base")
        excerpt = document.page_content.strip()[:2000]
        part = f"Source: {source}\n{excerpt}"
        if len(part) > remaining_chars:
            part = part[:remaining_chars]
        if part:
            context_parts.append(part)
            remaining_chars -= len(part)
        if remaining_chars <= 0:
            break
    context = "\n\n".join(context_parts)

    # Build final prompt
    prompt = (
        system_prompt
        + "\n\n"
        + rag_prompt.format(
            context=context,
            question=question
        )
    )

    # Generate answer
    response = llm.invoke(prompt)

    return response.content