import datetime
import json
import csv
import io
import os
from fastapi import APIRouter, Depends, HTTPException, status, Security
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import List, Optional, Dict, Any

from app.database import get_db
from app.models.db_models import (
    Admin, User, Startup, StartupImage, StartupSpotlight,
    Program, Event, EventRegistration, Resource, YouTubeResource, Mentor,
    Download, Bookmark, Notification, Analytics, ChatHistory
)
from app.auth_utils import (
    hash_password, verify_password, create_access_token
)

router = APIRouter(prefix="/api")
security_bearer = HTTPBearer()

# ==========================================================================
# AUTHENTICATION DEPENDENCIES
# ==========================================================================

def get_current_user_or_none(credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False)), db: Session = Depends(get_db)):
    if not credentials:
        return None
    token = credentials.credentials
    from app.auth_utils import decode_access_token
    payload = decode_access_token(token)
    if not payload or payload.get("role") != "student":
        return None
    return db.query(User).filter(User.id == payload.get("sub")).first()

def get_current_user(credentials: HTTPAuthorizationCredentials = Security(security_bearer), db: Session = Depends(get_db)):
    token = credentials.credentials
    from app.auth_utils import decode_access_token
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token or expired session")
    if payload.get("role") != "student":
        raise HTTPException(status_code=403, detail="Access denied. Students only.")
    user = db.query(User).filter(User.id == payload.get("sub")).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def get_current_admin(credentials: HTTPAuthorizationCredentials = Security(security_bearer), db: Session = Depends(get_db)):
    token = credentials.credentials
    from app.auth_utils import decode_access_token
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token or expired session")
    if payload.get("role") not in ["admin", "superadmin"]:
        raise HTTPException(status_code=403, detail="Access denied. Administrators only.")
    admin = db.query(Admin).filter(Admin.id == payload.get("sub")).first()
    if not admin:
        raise HTTPException(status_code=401, detail="Admin account not found")
    return admin

# ==========================================================================
# PYDANTIC SCHEMAS
# ==========================================================================

class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    department: Optional[str] = None
    year: Optional[str] = None
    interests: Optional[List[str]] = []

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class AdminLogin(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str
    email: str

class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    department: Optional[str] = None
    year: Optional[str] = None
    interests: Optional[List[str]] = None
    bio: Optional[str] = None

class StartupCreateUpdate(BaseModel):
    name: str
    founder: str
    logo: Optional[str] = None
    description: str
    domain: str
    website: Optional[str] = None
    program_id: Optional[str] = None
    funding_stage: Optional[str] = None
    investment: Optional[str] = None
    year: Optional[int] = None
    social_links: Optional[Dict[str, str]] = {}
    status: Optional[str] = "active"
    tags: Optional[List[str]] = []
    is_featured: Optional[bool] = False
    scheduled_spotlight: Optional[str] = None

class ProgramCreateUpdate(BaseModel):
    name: str
    description: str
    eligibility: Optional[str] = None
    timeline: Optional[str] = None
    application: Optional[str] = None
    faqs: Optional[List[Dict[str, str]]] = []
    is_featured: Optional[bool] = False

class EventCreateUpdate(BaseModel):
    title: str
    description: str
    venue: str
    date: str
    time: Optional[str] = None
    seats: Optional[int] = None
    registration_deadline: Optional[str] = None
    registration_link: Optional[str] = None
    status: Optional[str] = "upcoming"
    tags: Optional[List[str]] = []

class EventRegisterRequest(BaseModel):
    name: str
    email: EmailStr
    phone: str
    department: Optional[str] = None
    year: Optional[str] = None
    interest: Optional[str] = None

class ResourceCreateUpdate(BaseModel):
    title: str
    description: Optional[str] = None
    category: str
    tags: Optional[List[str]] = []
    file_path: str
    thumbnail_url: Optional[str] = None
    related_program_id: Optional[str] = None
    related_startup_id: Optional[str] = None

class YouTubeCreateUpdate(BaseModel):
    title: str
    description: Optional[str] = None
    thumbnail_url: Optional[str] = None
    duration: Optional[str] = None
    speaker: Optional[str] = None
    category: Optional[str] = None
    tags: Optional[List[str]] = []
    youtube_url: str
    related_startup_id: Optional[str] = None
    related_program_id: Optional[str] = None

class MentorCreateUpdate(BaseModel):
    name: str
    designation: str
    experience: Optional[str] = None
    expertise: Optional[List[str]] = []
    linkedin: Optional[str] = None
    bio: Optional[str] = None
    mentored_startups: Optional[List[str]] = []

# ==========================================================================
# PUBLIC & STUDENT ENDPOINTS
# ==========================================================================

# --- AUTH ROUTES ---

@router.post("/auth/register", response_model=TokenResponse)
def register_user(payload: UserRegister, db: Session = Depends(get_db)):
    raise HTTPException(status_code=403, detail="Student registration is disabled.")

@router.post("/auth/login", response_model=TokenResponse)
def login_user(payload: UserLogin, db: Session = Depends(get_db)):
    raise HTTPException(status_code=403, detail="Student login is disabled.")

@router.post("/auth/admin/login", response_model=TokenResponse)
def login_admin(payload: AdminLogin, db: Session = Depends(get_db)):
    admin = db.query(Admin).filter(Admin.username == payload.username).first()
    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(status_code=400, detail="Invalid username or password")
    
    token = create_access_token({"sub": admin.id, "role": admin.role})
    return {"access_token": token, "role": admin.role, "name": admin.name, "email": admin.email}

@router.get("/auth/me")
def get_me(credentials: HTTPAuthorizationCredentials = Security(security_bearer), db: Session = Depends(get_db)):
    token = credentials.credentials
    from app.auth_utils import decode_access_token
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Expired/invalid token")
    
    role = payload.get("role")
    if role in ["student"]:
        user = db.query(User).filter(User.id == payload.get("sub")).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": "student",
            "department": user.department,
            "year": user.year,
            "bio": user.bio,
            "interests": json.loads(user.interests or "[]")
        }
    else:
        admin = db.query(Admin).filter(Admin.id == payload.get("sub")).first()
        if not admin:
            raise HTTPException(status_code=404, detail="Admin not found")
        return {
            "id": admin.id,
            "name": admin.name,
            "email": admin.email,
            "role": admin.role,
            "username": admin.username
        }

@router.put("/auth/profile")
def update_profile(payload: UserProfileUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.name is not None:
        current_user.name = payload.name
    if payload.department is not None:
        current_user.department = payload.department
    if payload.year is not None:
        current_user.year = payload.year
    if payload.bio is not None:
        current_user.bio = payload.bio
    if payload.interests is not None:
        current_user.interests = json.dumps(payload.interests)
        
    db.commit()
    db.refresh(current_user)
    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "department": current_user.department,
        "year": current_user.year,
        "bio": current_user.bio,
        "interests": json.loads(current_user.interests or "[]")
    }

# --- STARTUPS DIRECTORY ---

@router.get("/startups")
def get_startups(
    q: Optional[str] = None,
    domain: Optional[str] = None,
    funding: Optional[str] = None,
    program_id: Optional[str] = None,
    featured: Optional[bool] = None,
    sort_by: Optional[str] = "name",
    db: Session = Depends(get_db)
):
    query = db.query(Startup).filter(Startup.status == "active")
    
    if q:
        query = query.filter(Startup.name.like(f"%{q}%") | Startup.description.like(f"%{q}%"))
    if domain:
        query = query.filter(Startup.domain == domain)
    if funding:
        query = query.filter(Startup.funding_stage == funding)
    if program_id:
        query = query.filter(Startup.program_id == program_id)
    if featured is not None:
        query = query.filter(Startup.is_featured == featured)
        
    if sort_by == "year":
        query = query.order_by(Startup.year.desc())
    else:
        query = query.order_by(Startup.name.asc())
        
    startups = query.all()
    
    result = []
    for s in startups:
        result.append({
            "id": s.id,
            "name": s.name,
            "founder": s.founder,
            "logo": s.logo,
            "description": s.description,
            "domain": s.domain,
            "website": s.website,
            "funding_stage": s.funding_stage,
            "investment": s.investment,
            "year": s.year,
            "tags": json.loads(s.tags or "[]"),
            "social_links": json.loads(s.social_links or "{}"),
            "is_featured": s.is_featured,
            "program_name": s.program.name if s.program else None
        })
    return result

@router.get("/startups/spotlight")
def get_spotlight(db: Session = Depends(get_db)):
    # 1. Check for manual scheduled spotlight for today
    today = datetime.date.today()
    spotlight_record = db.query(StartupSpotlight).filter(StartupSpotlight.spotlight_date == today).first()
    
    if spotlight_record and spotlight_record.startup:
        startup = spotlight_record.startup
    else:
        # 2. Automatic fallback: rotate daily
        all_active = db.query(Startup).filter(Startup.status == "active").order_by(Startup.name).all()
        if not all_active:
            raise HTTPException(status_code=404, detail="No active startups found")
        
        day_index = today.toordinal() % len(all_active)
        startup = all_active[day_index]
        
    return {
        "id": startup.id,
        "name": startup.name,
        "founder": startup.founder,
        "logo": startup.logo,
        "description": startup.description,
        "domain": startup.domain,
        "website": startup.website,
        "funding_stage": startup.funding_stage,
        "investment": startup.investment,
        "year": startup.year,
        "tags": json.loads(startup.tags or "[]"),
        "social_links": json.loads(startup.social_links or "{}"),
        "program_name": startup.program.name if startup.program else None
    }

@router.get("/startups/{id}")
def get_startup_details(id: str, db: Session = Depends(get_db)):
    s = db.query(Startup).filter(Startup.id == id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Startup not found")
        
    # Find related startups (same domain/program)
    related = db.query(Startup).filter(
        Startup.id != id,
        Startup.status == "active",
        (Startup.domain == s.domain) | (Startup.program_id == s.program_id)
    ).limit(3).all()
    
    # Related resources & videos
    resources = db.query(Resource).filter(Resource.related_startup_id == id).all()
    videos = db.query(YouTubeResource).filter(YouTubeResource.related_startup_id == id).all()
    
    return {
        "id": s.id,
        "name": s.name,
        "founder": s.founder,
        "logo": s.logo,
        "description": s.description,
        "domain": s.domain,
        "website": s.website,
        "funding_stage": s.funding_stage,
        "investment": s.investment,
        "year": s.year,
        "tags": json.loads(s.tags or "[]"),
        "social_links": json.loads(s.social_links or "{}"),
        "program_name": s.program.name if s.program else None,
        "related_startups": [{"id": r.id, "name": r.name, "domain": r.domain, "logo": r.logo} for r in related],
        "resources": [{"id": res.id, "title": res.title, "file_path": res.file_path, "category": res.category} for res in resources],
        "videos": [{"id": vid.id, "title": vid.title, "youtube_url": vid.youtube_url, "speaker": vid.speaker} for vid in videos]
    }

# --- BOOKMARKS ROUTE ---

@router.post("/startups/{id}/bookmark")
def toggle_bookmark(id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    startup = db.query(Startup).filter(Startup.id == id).first()
    if not startup:
        raise HTTPException(status_code=404, detail="Startup not found")
        
    bookmark = db.query(Bookmark).filter(Bookmark.user_id == current_user.id, Bookmark.startup_id == id).first()
    if bookmark:
        db.delete(bookmark)
        db.commit()
        return {"status": "unbookmarked"}
    else:
        new_bookmark = Bookmark(user_id=current_user.id, startup_id=id)
        db.add(new_bookmark)
        db.commit()
        return {"status": "bookmarked"}

# --- INCUBATION PROGRAMS ---

@router.get("/programs")
def get_programs(db: Session = Depends(get_db)):
    progs = db.query(Program).all()
    result = []
    for p in progs:
        result.append({
            "id": p.id,
            "name": p.name,
            "description": p.description,
            "eligibility": p.eligibility,
            "timeline": p.timeline,
            "application": p.application,
            "faqs": json.loads(p.faqs or "[]"),
            "is_featured": p.is_featured
        })
    return result

@router.get("/programs/{id}")
def get_program_details(id: str, db: Session = Depends(get_db)):
    p = db.query(Program).filter(Program.id == id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Program not found")
        
    # Get startups in this program
    cohort = db.query(Startup).filter(Startup.program_id == id, Startup.status == "active").all()
    resources = db.query(Resource).filter(Resource.related_program_id == id).all()
    videos = db.query(YouTubeResource).filter(YouTubeResource.related_program_id == id).all()
    
    return {
        "id": p.id,
        "name": p.name,
        "description": p.description,
        "eligibility": p.eligibility,
        "timeline": p.timeline,
        "application": p.application,
        "faqs": json.loads(p.faqs or "[]"),
        "is_featured": p.is_featured,
        "startups": [{"id": s.id, "name": s.name, "domain": s.domain, "logo": s.logo} for s in cohort],
        "resources": [{"id": r.id, "title": r.title, "file_path": r.file_path, "category": r.category} for r in resources],
        "videos": [{"id": v.id, "title": v.title, "youtube_url": v.youtube_url, "speaker": v.speaker} for v in videos]
    }

# --- EVENTS ---

@router.get("/events")
def get_events(status_filter: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Event)
    if status_filter:
        query = query.filter(Event.status == status_filter)
    events = query.order_by(Event.created_at.desc()).all()
    
    result = []
    for e in events:
        result.append({
            "id": e.id,
            "banner": e.banner or "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=60",
            "title": e.title,
            "description": e.description,
            "venue": e.venue,
            "date": e.date,
            "time": e.time,
            "seats": e.seats,
            "registration_deadline": e.registration_deadline,
            "registration_link": e.registration_link,
            "status": e.status,
            "tags": json.loads(e.tags or "[]")
        })
    return result

@router.post("/events/{id}/register")
def register_for_event(id: str, payload: EventRegisterRequest, current_user: Optional[User] = Depends(get_current_user_or_none), db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    # Check registration limit
    count = db.query(EventRegistration).filter(EventRegistration.event_id == id).count()
    if event.seats and count >= event.seats:
        raise HTTPException(status_code=400, detail="Event is fully booked")
        
    # Check duplicate registration
    duplicate = db.query(EventRegistration).filter(
        EventRegistration.event_id == id,
        EventRegistration.email == payload.email
    ).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="You are already registered for this event")
        
    registration = EventRegistration(
        event_id=id,
        user_id=current_user.id if current_user else None,
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        department=payload.department,
        year=payload.year,
        interest=payload.interest
    )
    db.add(registration)
    db.commit()
    return {"status": "success", "message": "Successfully registered for event"}

# --- RESOURCES ---

@router.get("/resources")
def get_resources(q: Optional[str] = None, category: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Resource)
    if q:
        query = query.filter(Resource.title.like(f"%{q}%") | Resource.description.like(f"%{q}%"))
    if category:
        query = query.filter(Resource.category == category)
        
    res = query.all()
    result = []
    for r in res:
        result.append({
            "id": r.id,
            "title": r.title,
            "description": r.description,
            "category": r.category,
            "tags": json.loads(r.tags or "[]"),
            "file_path": r.file_path,
            "thumbnail_url": r.thumbnail_url or "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=150&auto=format&fit=crop&q=80",
            "downloads": r.downloads,
            "program_name": r.program.name if r.program else None,
            "startup_name": r.startup.name if r.startup else None
        })
    return result

@router.post("/resources/{id}/download")
def track_download(id: str, current_user: Optional[User] = Depends(get_current_user_or_none), db: Session = Depends(get_db)):
    res = db.query(Resource).filter(Resource.id == id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Resource not found")
        
    res.downloads += 1
    download = Download(user_id=current_user.id if current_user else None, resource_id=id)
    db.add(download)
    db.commit()
    return {"status": "success", "downloads": res.downloads}

# --- YOUTUBE RESOURCES ---

@router.get("/youtube")
def get_youtube_library(q: Optional[str] = None, category: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(YouTubeResource)
    if q:
        query = query.filter(YouTubeResource.title.like(f"%{q}%") | YouTubeResource.description.like(f"%{q}%"))
    if category:
        query = query.filter(YouTubeResource.category == category)
        
    vids = query.all()
    result = []
    for v in vids:
        result.append({
            "id": v.id,
            "title": v.title,
            "description": v.description,
            "thumbnail_url": v.thumbnail_url or "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=320&auto=format&fit=crop&q=80",
            "duration": v.duration,
            "speaker": v.speaker,
            "category": v.category,
            "tags": json.loads(v.tags or "[]"),
            "youtube_url": v.youtube_url,
            "startup_name": v.startup.name if v.startup else None,
            "program_name": v.program.name if v.program else None
        })
    return result

# --- MENTORS ---

@router.get("/mentors")
def get_mentors(db: Session = Depends(get_db)):
    # Automatic Weekly Mentor Rotation
    today = datetime.date.today()
    week_index = today.toordinal() // 7
    
    mentors = db.query(Mentor).order_by(Mentor.name).all()
    if not mentors:
        return []
        
    # Place weekly featured mentor at the top
    featured_index = week_index % len(mentors)
    featured = mentors[featured_index]
    
    # Re-order array to put featured at index 0
    ordered = [featured] + [m for m in mentors if m.id != featured.id]
    
    result = []
    for m in ordered:
        result.append({
            "id": m.id,
            "photo": m.photo or "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
            "name": m.name,
            "designation": m.designation,
            "experience": m.experience,
            "expertise": json.loads(m.expertise or "[]"),
            "linkedin": m.linkedin,
            "bio": m.bio,
            "mentored_startups": json.loads(m.mentored_startups or "[]"),
            "is_featured_this_week": (m.id == featured.id)
        })
    return result

# --- STUDENT DASHBOARD ---

@router.get("/student/dashboard")
def get_student_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # 1. Bookmarked Startups
    bookmarks = db.query(Bookmark).filter(Bookmark.user_id == current_user.id).all()
    b_startups = [b.startup for b in bookmarks if b.startup]
    
    # 2. Registered Events
    registrations = db.query(EventRegistration).filter(EventRegistration.user_id == current_user.id).all()
    r_events = [reg.event for reg in registrations if reg.event]
    
    # 3. Downloaded files
    downloads = db.query(Download).filter(Download.user_id == current_user.id).all()
    d_resources = [d.resource for d in downloads if d.resource]
    
    # 4. Recommended programs (matching user interests)
    user_interests = json.loads(current_user.interests or "[]")
    recommended_programs = []
    if user_interests:
        programs = db.query(Program).all()
        for p in programs:
            p_text = f"{p.name} {p.description}".lower()
            if any(interest.lower() in p_text for interest in user_interests):
                recommended_programs.append(p)
    # If no interest match, just recommend featured
    if not recommended_programs:
        recommended_programs = db.query(Program).filter(Program.is_featured == True).limit(2).all()
        
    # 5. Today's spotlight startup
    spotlight = None
    try:
        spotlight = get_spotlight(db)
    except:
        pass
        
    # 6. Upcoming events
    upcoming = db.query(Event).filter(Event.status == "upcoming").limit(3).all()
    
    # 7. Recommended videos
    videos = db.query(YouTubeResource).limit(3).all()
    
    return {
        "bookmarked_startups": [{"id": s.id, "name": s.name, "domain": s.domain, "logo": s.logo} for s in b_startups],
        "registered_events": [{"id": e.id, "title": e.title, "date": e.date, "venue": e.venue} for e in r_events],
        "downloaded_files": [{"id": r.id, "title": r.title, "category": r.category, "file_path": r.file_path} for r in d_resources],
        "recommended_programs": [{"id": p.id, "name": p.name, "description": p.description} for p in recommended_programs],
        "spotlight_startup": spotlight,
        "upcoming_events": [{"id": e.id, "title": e.title, "date": e.date, "venue": e.venue} for e in upcoming],
        "recommended_videos": [{"id": v.id, "title": v.title, "youtube_url": v.youtube_url, "thumbnail_url": v.thumbnail_url} for v in videos]
    }

# ==========================================================================
# ADMIN CRUD ENDPOINTS (Role authorization via get_current_admin)
# ==========================================================================

# --- ADMIN DASHBOARD ---
@router.get("/admin/dashboard")
def get_admin_dashboard_stats(admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return {
        "total_startups": db.query(Startup).filter(Startup.status == "active").count(),
        "total_events": db.query(Event).count(),
        "total_users": db.query(User).count(),
        "total_registrations": db.query(EventRegistration).count(),
        "total_resources": db.query(Resource).count(),
        "total_mentors": db.query(Mentor).count(),
        "total_downloads": db.query(Download).count(),
        "today_registrations": db.query(EventRegistration).filter(EventRegistration.timestamp >= datetime.datetime.utcnow().date()).count()
    }

# --- STARTUPS CRUD ---

@router.post("/admin/startups")
def create_startup(payload: StartupCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    startup = Startup(
        social_links=json.dumps(payload.social_links),
        tags=json.dumps(payload.tags),
        **payload.dict(exclude={"social_links", "tags"})
    )
    db.add(startup)
    db.commit()
    db.refresh(startup)
    return startup

@router.put("/admin/startups/{id}")
def update_startup(id: str, payload: StartupCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    startup = db.query(Startup).filter(Startup.id == id).first()
    if not startup:
        raise HTTPException(status_code=404, detail="Startup not found")
        
    for k, v in payload.dict(exclude={"social_links", "tags"}).items():
        setattr(startup, k, v)
    startup.social_links = json.dumps(payload.social_links)
    startup.tags = json.dumps(payload.tags)
    
    db.commit()
    db.refresh(startup)
    return startup

@router.delete("/admin/startups/{id}")
def delete_startup(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    startup = db.query(Startup).filter(Startup.id == id).first()
    if not startup:
        raise HTTPException(status_code=404, detail="Startup not found")
    db.delete(startup)
    db.commit()
    return {"detail": "Startup deleted"}

@router.post("/admin/startups/{id}/spotlight")
def schedule_spotlight(id: str, spotlight_date: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    startup = db.query(Startup).filter(Startup.id == id).first()
    if not startup:
        raise HTTPException(status_code=404, detail="Startup not found")
        
    try:
        date_val = datetime.datetime.strptime(spotlight_date, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
        
    # Delete existing spotlight for this date
    existing = db.query(StartupSpotlight).filter(StartupSpotlight.spotlight_date == date_val).first()
    if existing:
        db.delete(existing)
        
    spotlight = StartupSpotlight(startup_id=id, spotlight_date=date_val, is_manual_override=True)
    db.add(spotlight)
    db.commit()
    return {"status": "success", "message": f"Startup spotlight manually scheduled for {spotlight_date}"}

# --- PROGRAMS CRUD ---

@router.post("/admin/programs")
def create_program(payload: ProgramCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    program = Program(
        faqs=json.dumps(payload.faqs),
        **payload.dict(exclude={"faqs"})
    )
    db.add(program)
    db.commit()
    db.refresh(program)
    return program

@router.put("/admin/programs/{id}")
def update_program(id: str, payload: ProgramCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    program = db.query(Program).filter(Program.id == id).first()
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
        
    for k, v in payload.dict(exclude={"faqs"}).items():
        setattr(program, k, v)
    program.faqs = json.dumps(payload.faqs)
    
    db.commit()
    db.refresh(program)
    return program

@router.delete("/admin/programs/{id}")
def delete_program(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    program = db.query(Program).filter(Program.id == id).first()
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")
    db.delete(program)
    db.commit()
    return {"detail": "Program deleted"}

# --- EVENTS CRUD ---

@router.post("/admin/events")
def create_event(payload: EventCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    event = Event(
        tags=json.dumps(payload.tags),
        **payload.dict(exclude={"tags"})
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event

@router.put("/admin/events/{id}")
def update_event(id: str, payload: EventCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    for k, v in payload.dict(exclude={"tags"}).items():
        setattr(event, k, v)
    event.tags = json.dumps(payload.tags)
    
    db.commit()
    db.refresh(event)
    return event

@router.delete("/admin/events/{id}")
def delete_event(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    db.delete(event)
    db.commit()
    return {"detail": "Event deleted"}

# --- EVENT REGISTRATION ACTIONS ---

@router.get("/admin/events/{id}/registrations")
def get_event_registrations(id: str, q: Optional[str] = None, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    query = db.query(EventRegistration).filter(EventRegistration.event_id == id)
    if q:
        query = query.filter(EventRegistration.name.like(f"%{q}%") | EventRegistration.email.like(f"%{q}%"))
    regs = query.order_by(EventRegistration.timestamp.desc()).all()
    
    result = []
    for r in regs:
        result.append({
            "id": r.id,
            "name": r.name,
            "email": r.email,
            "phone": r.phone,
            "department": r.department,
            "year": r.year,
            "interest": r.interest,
            "timestamp": r.timestamp.isoformat()
        })
    return result

@router.get("/admin/events/{id}/registrations/csv")
def download_event_registrations_csv(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    regs = db.query(EventRegistration).filter(EventRegistration.event_id == id).all()
    
    output = io.StringIO()
    # Write UTF-8 Byte Order Mark for Excel
    output.write('\ufeff')
    writer = csv.writer(output)
    writer.writerow(["Name", "Email", "Phone", "Department", "Year", "Statement of Interest", "Timestamp"])
    
    for r in regs:
        writer.writerow([r.name, r.email, r.phone, r.department or "", r.year or "", r.interest or "", r.timestamp.isoformat()])
        
    response = StreamingResponse(io.BytesIO(output.getvalue().encode('utf-8-sig')), media_type="text/csv")
    clean_title = event.title.replace(" ", "_").replace("/", "-")
    response.headers["Content-Disposition"] = f"attachment; filename=registrations_{clean_title}.csv"
    return response

# --- RESOURCES CRUD ---

@router.post("/admin/resources")
def create_resource(payload: ResourceCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    res = Resource(
        tags=json.dumps(payload.tags),
        **payload.dict(exclude={"tags"})
    )
    db.add(res)
    db.commit()
    db.refresh(res)
    return res

@router.put("/admin/resources/{id}")
def update_resource(id: str, payload: ResourceCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    res = db.query(Resource).filter(Resource.id == id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Resource not found")
        
    for k, v in payload.dict(exclude={"tags"}).items():
        setattr(res, k, v)
    res.tags = json.dumps(payload.tags)
    
    db.commit()
    db.refresh(res)
    return res

@router.delete("/admin/resources/{id}")
def delete_resource(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    res = db.query(Resource).filter(Resource.id == id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Resource not found")
    db.delete(res)
    db.commit()
    return {"detail": "Resource deleted"}

# --- YOUTUBE RESOURCES CRUD ---

@router.post("/admin/youtube")
def create_youtube_video(payload: YouTubeCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    vid = YouTubeResource(
        tags=json.dumps(payload.tags),
        **payload.dict(exclude={"tags"})
    )
    db.add(vid)
    db.commit()
    db.refresh(vid)
    return vid

@router.put("/admin/youtube/{id}")
def update_youtube_video(id: str, payload: YouTubeCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    vid = db.query(YouTubeResource).filter(YouTubeResource.id == id).first()
    if not vid:
        raise HTTPException(status_code=404, detail="Video not found")
        
    for k, v in payload.dict(exclude={"tags"}).items():
        setattr(vid, k, v)
    vid.tags = json.dumps(payload.tags)
    
    db.commit()
    db.refresh(vid)
    return vid

@router.delete("/admin/youtube/{id}")
def delete_youtube_video(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    vid = db.query(YouTubeResource).filter(YouTubeResource.id == id).first()
    if not vid:
        raise HTTPException(status_code=404, detail="Video not found")
    db.delete(vid)
    db.commit()
    return {"detail": "Video deleted"}

# --- MENTORS CRUD ---

@router.post("/admin/mentors")
def create_mentor(payload: MentorCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    mentor = Mentor(
        expertise=json.dumps(payload.expertise),
        mentored_startups=json.dumps(payload.mentored_startups),
        **payload.dict(exclude={"expertise", "mentored_startups"})
    )
    db.add(mentor)
    db.commit()
    db.refresh(mentor)
    return mentor

@router.put("/admin/mentors/{id}")
def update_mentor(id: str, payload: MentorCreateUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    mentor = db.query(Mentor).filter(Mentor.id == id).first()
    if not mentor:
        raise HTTPException(status_code=404, detail="Mentor not found")
        
    for k, v in payload.dict(exclude={"expertise", "mentored_startups"}).items():
        setattr(mentor, k, v)
    mentor.expertise = json.dumps(payload.expertise)
    mentor.mentored_startups = json.dumps(payload.mentored_startups)
    
    db.commit()
    db.refresh(mentor)
    return mentor

@router.delete("/admin/mentors/{id}")
def delete_mentor(id: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    mentor = db.query(Mentor).filter(Mentor.id == id).first()
    if not mentor:
        raise HTTPException(status_code=404, detail="Mentor not found")
    db.delete(mentor)
    db.commit()
    return {"detail": "Mentor deleted"}
