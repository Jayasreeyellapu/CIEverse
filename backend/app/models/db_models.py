import datetime
import uuid
from sqlalchemy import Column, String, Integer, Boolean, Text, ForeignKey, DateTime, Date, Float
from sqlalchemy.orm import relationship
from app.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Admin(Base):
    __tablename__ = "admins"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    role = Column(String(20), default="manager") # superadmin, manager
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class User(Base):
    __tablename__ = "users"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    name = Column(String(100), nullable=False)
    department = Column(String(100), nullable=True)
    year = Column(String(20), nullable=True) # 1st, 2nd, etc.
    resume_path = Column(String(255), nullable=True)
    bio = Column(Text, nullable=True)
    interests = Column(Text, default="[]") # JSON list of interests
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    chats = relationship("ChatHistory", back_populates="user", cascade="all, delete-orphan")
    registrations = relationship("EventRegistration", back_populates="user")
    downloads = relationship("Download", back_populates="user", cascade="all, delete-orphan")
    bookmarks = relationship("Bookmark", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")

class ChatHistory(Base):
    __tablename__ = "chat_history"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    session_id = Column(String(100), unique=True, nullable=False, index=True)
    title = Column(String(200), default="New Chat")
    messages = Column(Text, default="[]") # JSON content of messages
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="chats")

class Startup(Base):
    __tablename__ = "startups"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False, unique=True, index=True)
    founder = Column(String(100), nullable=False)
    logo = Column(String(255), nullable=True)
    description = Column(Text, nullable=False)
    domain = Column(String(100), nullable=False, index=True) # e.g. Healthcare, AI, Deep Tech
    website = Column(String(255), nullable=True)
    program_id = Column(String(36), ForeignKey("programs.id", ondelete="SET NULL"), nullable=True)
    funding_stage = Column(String(50), nullable=True) # Seed, Pre-Seed, etc.
    investment = Column(String(100), nullable=True)
    year = Column(Integer, nullable=True)
    social_links = Column(Text, default="{}") # JSON dictionary of socials
    status = Column(String(20), default="active") # active, graduated, archived
    tags = Column(Text, default="[]") # JSON list of tags
    is_featured = Column(Boolean, default=False)
    scheduled_spotlight = Column(String(20), nullable=True) # YYYY-MM-DD format if scheduled
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    program = relationship("Program", back_populates="startups")
    images = relationship("StartupImage", back_populates="startup", cascade="all, delete-orphan")
    spotlights = relationship("StartupSpotlight", back_populates="startup", cascade="all, delete-orphan")
    bookmarks = relationship("Bookmark", back_populates="startup", cascade="all, delete-orphan")
    resources = relationship("Resource", back_populates="startup")
    videos = relationship("YouTubeResource", back_populates="startup")

class StartupImage(Base):
    __tablename__ = "startup_images"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    startup_id = Column(String(36), ForeignKey("startups.id", ondelete="CASCADE"), nullable=False)
    url = Column(String(255), nullable=False)

    startup = relationship("Startup", back_populates="images")

class StartupSpotlight(Base):
    __tablename__ = "startup_spotlight"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    startup_id = Column(String(36), ForeignKey("startups.id", ondelete="CASCADE"), nullable=False)
    spotlight_date = Column(Date, unique=True, nullable=False, index=True)
    is_manual_override = Column(Boolean, default=False)

    startup = relationship("Startup", back_populates="spotlights")

class Program(Base):
    __tablename__ = "programs"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False, unique=True, index=True) # Avishkar, Ojas, etc.
    description = Column(Text, nullable=False)
    eligibility = Column(Text, nullable=True)
    timeline = Column(Text, nullable=True)
    application = Column(String(255), nullable=True) # Application link or info
    faqs = Column(Text, default="[]") # JSON list of QAs
    is_featured = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    startups = relationship("Startup", back_populates="program")
    resources = relationship("Resource", back_populates="program")
    videos = relationship("YouTubeResource", back_populates="program")

class Event(Base):
    __tablename__ = "events"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    banner = Column(String(255), nullable=True)
    title = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=False)
    venue = Column(String(200), nullable=False)
    date = Column(String(100), nullable=False) # Store as string to support "28 January 2026" or "June 2025"
    time = Column(String(100), nullable=True)
    seats = Column(Integer, nullable=True)
    registration_deadline = Column(String(100), nullable=True)
    registration_link = Column(String(255), nullable=True)
    status = Column(String(20), default="upcoming") # upcoming, active, past
    tags = Column(Text, default="[]") # JSON list of tags
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    registrations = relationship("EventRegistration", back_populates="event", cascade="all, delete-orphan")

class EventRegistration(Base):
    __tablename__ = "event_registrations"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    event_id = Column(String(36), ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=False)
    department = Column(String(100), nullable=True)
    year = Column(String(20), nullable=True)
    resume = Column(String(255), nullable=True) # File path of uploaded resume
    interest = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    event = relationship("Event", back_populates="registrations")
    user = relationship("User", back_populates="registrations")

class Resource(Base):
    __tablename__ = "resources"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    title = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=True)
    category = Column(String(100), nullable=False, index=True) # Pitch Deck, Canvas, Guide, Policy, etc.
    tags = Column(Text, default="[]") # JSON list of tags
    file_path = Column(String(255), nullable=False) # Path/URL to resource file
    thumbnail_url = Column(String(255), nullable=True)
    downloads = Column(Integer, default=0)
    related_program_id = Column(String(36), ForeignKey("programs.id", ondelete="SET NULL"), nullable=True)
    related_startup_id = Column(String(36), ForeignKey("startups.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    program = relationship("Program", back_populates="resources")
    startup = relationship("Startup", back_populates="resources")
    download_records = relationship("Download", back_populates="resource", cascade="all, delete-orphan")

class YouTubeResource(Base):
    __tablename__ = "youtube_resources"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    title = Column(String(200), nullable=False, index=True)
    description = Column(Text, nullable=True)
    thumbnail_url = Column(String(255), nullable=True)
    duration = Column(String(50), nullable=True)
    speaker = Column(String(100), nullable=True)
    category = Column(String(100), nullable=True, index=True)
    tags = Column(Text, default="[]")
    youtube_url = Column(String(255), nullable=False)
    related_startup_id = Column(String(36), ForeignKey("startups.id", ondelete="SET NULL"), nullable=True)
    related_program_id = Column(String(36), ForeignKey("programs.id", ondelete="SET NULL"), nullable=True)

    # Relationships
    startup = relationship("Startup", back_populates="videos")
    program = relationship("Program", back_populates="videos")

class Mentor(Base):
    __tablename__ = "mentors"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    photo = Column(String(255), nullable=True)
    name = Column(String(100), nullable=False, index=True)
    designation = Column(String(100), nullable=False)
    experience = Column(String(50), nullable=True)
    expertise = Column(Text, default="[]") # JSON list of expertise areas
    linkedin = Column(String(255), nullable=True)
    bio = Column(Text, nullable=True)
    mentored_startups = Column(Text, default="[]") # JSON list of startup names
    rotation_week = Column(Integer, default=0) # Represents the week index this mentor is featured in rotation

class Download(Base):
    __tablename__ = "downloads"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    resource_id = Column(String(36), ForeignKey("resources.id", ondelete="CASCADE"), nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="downloads")
    resource = relationship("Resource", back_populates="download_records")

class Bookmark(Base):
    __tablename__ = "bookmarks"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    startup_id = Column(String(36), ForeignKey("startups.id", ondelete="CASCADE"), nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="bookmarks")
    startup = relationship("Startup", back_populates="bookmarks")

class Notification(Base):
    __tablename__ = "notifications"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    message = Column(String(255), nullable=False)
    is_read = Column(Boolean, default=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="notifications")

class Analytics(Base):
    __tablename__ = "analytics"
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    metric_name = Column(String(100), nullable=False, index=True)
    metric_value = Column(Text, default="{}") # JSON value
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
