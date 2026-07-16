import datetime
import json
from app.database import Base, engine, SessionLocal
from app.models.db_models import Admin, User, Startup, Program, Event, Resource, YouTubeResource, Mentor
from app.auth_utils import hash_password

def seed():
    # Create tables
    print("Creating tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
    # Check if already seeded
    if db.query(Admin).first() is not None:
        print("Database already contains data. Seeding skipped.")
        db.close()
        return
        
    print("Seeding default admin and user...")
    # Admin
    admin_pw = hash_password("admin123")
    admin = Admin(
        username="admin",
        password_hash=admin_pw,
        email="admin@cieverse.iiit.ac.in",
        name="CIE Administrator",
        role="superadmin"
    )
    db.add(admin)
    db.commit()
    
    print("Seeding programs...")
    programs_data = [
        {
            "name": "Avishkar Venture Studio",
            "description": "Flagship deep-tech venture studio and accelerator; 6-month cohort twice a year, seed funding up to ₹40 lakh, IIIT-H faculty mentoring.",
            "eligibility": "Registered in India; full-time founder; ideally has a basic MVP with customer validation; emerging-tech solution (AI, AR/VR, robotics, ML, CV, NLP).",
            "timeline": "6-month cohort, starts twice a year.",
            "application": "https://cie.iiit.ac.in/avishkar/",
            "faqs": json.dumps([
                {"q": "What is the funding amount?", "a": "Seed funding up to ₹40 lakh is provided."},
                {"q": "Is IIIT-H faculty mentoring available?", "a": "Yes, selected startups get direct access to IIIT-H researchers and faculty."}
            ]),
            "is_featured": True
        },
        {
            "name": "OJAS MedTech Incubator & Accelerator",
            "description": "Acceleration programme for healthcare-device and medtech startups, launched with DBT/BIRAC BioNEST support; seed funding up to ₹40 lakh, 6-month cohort twice a year.",
            "eligibility": "Registered in India; full-time founder; basic MVP with validation; emerging-tech base. Selected startups pay ₹4,500/seat, must take ≥1 incubation seat.",
            "timeline": "6-month cohort twice a year.",
            "application": "https://cie.iiit.ac.in/ojas/",
            "faqs": json.dumps([
                {"q": "Is residency mandatory?", "a": "Yes, selected startups must occupy at least 1 incubation seat at ₹4,500/seat."}
            ]),
            "is_featured": True
        },
        {
            "name": "AIC-IIITH Foundation (Social Tech Incubator)",
            "description": "Atal Incubation Centre (AIM, NITI Aayog) for tech-based social enterprises working toward UN SDGs; ends with a pitch for seed funding.",
            "eligibility": "Tech-enabled social enterprise; selected via AIC-IIITH's own screening.",
            "timeline": "Ongoing acceleration and incubation.",
            "application": "https://aic.iiit.ac.in/",
            "faqs": json.dumps([]),
            "is_featured": True
        },
        {
            "name": "MediaTech Accelerator (with Arka Media Works)",
            "description": "Co-run with Arka Media Works (Baahubali producers); funding up to ₹50 lakh plus market access, investor network, sales/marketing acceleration.",
            "eligibility": "Startup building AI in Virtual Production, Metaverse tech, or Media & Journalism; supported by DST, Govt of India.",
            "timeline": "4-month Cohort.",
            "application": "https://cie.iiit.ac.in/mediatech/",
            "faqs": json.dumps([]),
            "is_featured": False
        },
        {
            "name": "Mobility Accelerator",
            "description": "AI in Mobility accelerator; funding up to ₹50 lakh, same benefit structure as MediaTech.",
            "eligibility": "Startup building AI-driven mobility/ADAS/road-safety/freight solutions; DST-supported.",
            "timeline": "4-month Cohort.",
            "application": "https://cie.iiit.ac.in/mobility/",
            "faqs": json.dumps([]),
            "is_featured": False
        },
        {
            "name": "DST NIDHI – Entrepreneur in Residence (EIR)",
            "description": "Co-creation fellowship to build a deep-tech startup directly from IIIT-H research; ₹30,000/month fellowship plus seed funding up to ₹25 lakh on milestones.",
            "eligibility": "Min. 4 years UG/PG science-engineering education (or 3-yr degree + 2 yrs work exp.); full-time commitment; AI/ML, CV, or robotics solution; SC/ST applicants need caste certificate.",
            "timeline": "1-year fellowship.",
            "application": "https://cie.iiit.ac.in/dst-nidhi/",
            "faqs": json.dumps([]),
            "is_featured": True
        },
        {
            "name": "NIDHI-PRAYAS Prototyping Centre",
            "description": "Prototyping grant + Fab Lab (3D printing, cutting, welding, electrical lab).",
            "eligibility": "Indian citizen, 18+, valid ID. Startup <7 yrs old, genuinely new prototype, annual turnover ≤ ₹25 lakh. Academic/R&D innovators need institutional NOC.",
            "timeline": "Up to 18 months.",
            "application": "https://cie.iiit.ac.in/nidhi-prayas/",
            "faqs": json.dumps([]),
            "is_featured": False
        },
        {
            "name": "Idea Stage / Seeding Programme",
            "description": "Early-stage support for idea validation and MVP development before flagship cohort entry.",
            "eligibility": "Concept-stage founders; no MVP required yet.",
            "timeline": "Pre-incubation phase.",
            "application": "https://cie.iiit.ac.in/idea-stage/",
            "faqs": json.dumps([]),
            "is_featured": False
        },
        {
            "name": "PRIF – Women Entrepreneurs Programme",
            "description": "Run in partnership with Pernod Ricard India Foundation to support women-led tech enterprises.",
            "eligibility": "Women-led/co-led startups; joint CIE-PRIF screening criteria.",
            "timeline": "Annual cohorts.",
            "application": "https://cie.iiit.ac.in/prif/",
            "faqs": json.dumps([]),
            "is_featured": True
        },
        {
            "name": "Meta XR Startup Program",
            "description": "Meta-supported track for AR/VR/XR startups, run alongside CIE's core accelerators with dedicated technical support and Meta API access.",
            "eligibility": "AR/VR/XR-focused startup; Meta + CIE selection criteria.",
            "timeline": "6-month accelerator.",
            "application": "https://cie.iiit.ac.in/meta-xr/",
            "faqs": json.dumps([]),
            "is_featured": False
        }
    ]
    
    programs_map = {}
    for p in programs_data:
        prog = Program(**p)
        db.add(prog)
        db.commit()
        programs_map[p["name"]] = prog.id
        
    print("Seeding startups...")
    startups_data = [
        # Avishkar Startups
        {"name": "Dave.AI", "founder": "Sriram", "domain": "AI / Conversational Commerce", "description": "AI-powered virtual sales assistants for e-commerce and retail brands.", "program_name": "Avishkar Venture Studio", "funding_stage": "Pre-Series A", "investment": "₹80 Lakh", "year": 2019, "tags": ["AI", "SaaS", "Conversational commerce", "Retail"]},
        {"name": "X Machines", "founder": "Trivikram", "domain": "Deep Tech / AI / Robotics", "description": "Deep-tech robotics startup credited by its founder with CIE funding, tech support, and research mentoring.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹40 Lakh", "year": 2018, "tags": ["Robotics", "Deep Tech", "Hardware", "Agriculture"]},
        {"name": "Mashinga", "founder": "Nijil Mashinga", "domain": "Deep Tech / NLP", "description": "Deep-tech venture citing CIE's dedicated incubation environment, developer labs, and professor research connect.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹25 Lakh", "year": 2017, "tags": ["NLP", "AI", "Deep Tech", "Enterprise"]},
        {"name": "DreamVu", "founder": "Not publicly listed", "domain": "Computer Vision / Deep Tech", "description": "3D panoramic depth-perception camera tech for robotics and autonomous vehicles.", "program_name": "Avishkar Venture Studio", "funding_stage": "Series A", "investment": "₹1.5 Crore", "year": 2016, "tags": ["Computer Vision", "Robotics", "Hardware", "Deep Tech"]},
        {"name": "Sastra Robotics", "founder": "Aronin P.", "domain": "Robotics / Hardware", "description": "Robotics startup in CIE's deep-tech Avishkar track, building human-mimicking robotic arms for quality testing.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹40 Lakh", "year": 2015, "tags": ["Robotics", "Hardware", "Automation"]},
        {"name": "Hyrelabs", "founder": "Not publicly listed", "domain": "Deep Tech / HR Tech", "description": "Deep-tech product development for hiring and workforce technology.", "program_name": "Avishkar Venture Studio", "funding_stage": "Pre-Seed", "investment": "₹15 Lakh", "year": 2021, "tags": ["HR Tech", "AI", "Assessment"]},
        {"name": "InstoriEd", "founder": "Lalitha", "domain": "EdTech / AI", "description": "Avishkar-track startup listed under CIE's deep-tech portfolio specializing in creative writing and storytelling AI.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹30 Lakh", "year": 2020, "tags": ["EdTech", "AI", "NLP", "Storytelling"]},
        {"name": "NicheAI", "founder": "Not publicly listed", "domain": "AI / Video Analytics", "description": "AI-focused startup in CIE's deep-tech Avishkar cohort, specializing in real-time camera feed analysis.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹20 Lakh", "year": 2018, "tags": ["AI", "Computer Vision", "Video Analytics"]},
        {"name": "Docturnal", "founder": "Rahul Pathak", "domain": "HealthTech / Deep Tech", "description": "Healthtech-adjacent deep-tech venture in the Avishkar portfolio building non-invasive diagnostics for tuberculosis.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹40 Lakh", "year": 2016, "tags": ["HealthTech", "AI", "Acoustics", "Diagnostics"]},
        
        # Ojas Startups
        {"name": "Logy.AI", "founder": "Not publicly listed", "domain": "MedTech / AI Oral Diagnostics", "description": "Powers Colgate-Palmolive Nigeria's 'My Tooth Doc' WhatsApp bot, reaching 20M+ people using proprietary smartphone dental analysis.", "program_name": "OJAS MedTech Incubator & Accelerator", "funding_stage": "Growth", "investment": "₹45 Lakh", "year": 2020, "tags": ["MedTech", "AI", "Healthcare", "Diagnostics"]},
        {"name": "Astromeda", "founder": "Not publicly listed", "domain": "HealthTech / Smart Wearables", "description": "Healthtech company in CIE's Ojas MedTech track, designing smart health-monitoring textiles.", "program_name": "OJAS MedTech Incubator & Accelerator", "funding_stage": "Seed", "investment": "₹40 Lakh", "year": 2019, "tags": ["HealthTech", "Wearables", "Hardware"]},
        {"name": "PLEBC", "founder": "Not publicly listed", "domain": "MedTech / Implants", "description": "MedTech venture in CIE's Ojas incubator track building custom orthopedic solutions.", "program_name": "OJAS MedTech Incubator & Accelerator", "funding_stage": "Pre-Seed", "investment": "₹15 Lakh", "year": 2022, "tags": ["MedTech", "Healthcare", "Surgery"]},
        {"name": "eSkinDoctor", "founder": "Not publicly listed", "domain": "MedTech / Dermatology AI", "description": "AI-driven skin health diagnostics under the Ojas MedTech track, helping detect anomalies from photos.", "program_name": "OJAS MedTech Incubator & Accelerator", "funding_stage": "Seed", "investment": "₹35 Lakh", "year": 2021, "tags": ["MedTech", "AI", "Dermatology", "Healthcare"]},
        {"name": "Sparc Life", "founder": "Not publicly listed", "domain": "MedTech / Rehabilitation", "description": "MedTech company in CIE's Ojas incubator track, engineering active recovery devices.", "program_name": "OJAS MedTech Incubator & Accelerator", "funding_stage": "Seed", "investment": "₹30 Lakh", "year": 2020, "tags": ["MedTech", "Rehabilitation", "Hardware"]},
        
        # Social Tech / Sustainability
        {"name": "Saukhyam", "founder": "Anju Bisht", "domain": "Sustainability / FemTech", "description": "Reusable menstrual pads from banana-fibre agricultural waste; founder Anju Bisht was honoured in NITI Aayog's Women Transforming India list.", "program_name": "AIC-IIITH Foundation (Social Tech Incubator)", "funding_stage": "Seed / Grant", "investment": "₹25 Lakh", "year": 2019, "tags": ["Sustainability", "FemTech", "Agro-Waste", "Social Impact"]},
        
        # Space Tech / General
        {"name": "TakeMe2Space", "founder": "Ronak Samantray", "domain": "Space Tech / Deep Tech", "description": "Built MOI-1, world's first space cybercafe with onboard Nvidia GPU AI processing, launched on ISRO's PSLV-C62.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹50 Lakh", "year": 2022, "tags": ["Space Tech", "AI", "Hardware", "Edge Computing"]},
        
        # MediaTech Startups
        {"name": "JolyAI", "founder": "Not publicly listed", "domain": "Media / AI Content Tech", "description": "AI-driven content technology under CIE's MediaTech accelerator, automating video editing and enhancement.", "program_name": "MediaTech Accelerator (with Arka Media Works)", "funding_stage": "Seed", "investment": "₹50 Lakh", "year": 2023, "tags": ["MediaTech", "AI", "Video Editor"]},
        {"name": "Contelligenz", "founder": "Not publicly listed", "domain": "AI / Content Intelligence", "description": "Content-intelligence AI startup in CIE's MediaTech accelerator, personalizing content delivery.", "program_name": "MediaTech Accelerator (with Arka Media Works)", "funding_stage": "Seed", "investment": "₹45 Lakh", "year": 2021, "tags": ["MediaTech", "AI", "Analytics"]},
        {"name": "Choira", "founder": "Not publicly listed", "domain": "MediaTech / Audio SaaS", "description": "MediaTech-track startup under CIE's accelerator with Arka Media Works, building online audio collaboration tools.", "program_name": "MediaTech Accelerator (with Arka Media Works)", "funding_stage": "Seed", "investment": "₹30 Lakh", "year": 2022, "tags": ["MediaTech", "Audio", "Collaboration"]},
        {"name": "NeuralSync", "founder": "Not publicly listed", "domain": "AI / MediaTech", "description": "AI startup in CIE's MediaTech accelerator cohort, building photorealistic lip-syncing software.", "program_name": "MediaTech Accelerator (with Arka Media Works)", "funding_stage": "Seed", "investment": "₹50 Lakh", "year": 2023, "tags": ["MediaTech", "AI", "Synthetic Media"]},
        
        # Others
        {"name": "Onward Assist", "founder": "Not publicly listed", "domain": "HealthTech / AI Diagnostics", "description": "Featured CIE portfolio company specializing in oncology diagnostics and decision tools.", "program_name": "OJAS MedTech Incubator & Accelerator", "funding_stage": "Series A", "investment": "₹2 Crore", "year": 2018, "tags": ["HealthTech", "AI", "Oncology", "Pathology"]},
        {"name": "Hylenr Technologies", "founder": "Not publicly listed", "domain": "Cold Fusion / Energy Tech", "description": "Deep-tech venture profiled by CIE working on cold-fusion-based clean energy innovation.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹50 Lakh", "year": 2022, "tags": ["Energy", "Deep Tech", "Cold Fusion"]},
        {"name": "Unnayan Defence Technologies", "founder": "Not publicly listed", "domain": "Defence Tech / Counter-Drone", "description": "Indigenous counter-drone warfare technology, profiled in a CIE blog feature.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹40 Lakh", "year": 2023, "tags": ["Defence Tech", "Drones", "Security"]},
        {"name": "amPICQ", "founder": "Not publicly listed", "domain": "Quantum / Photonic Cryptography", "description": "Securing communications with photonic cryptography for the quantum era.", "program_name": "Avishkar Venture Studio", "funding_stage": "Pre-Seed", "investment": "₹20 Lakh", "year": 2024, "tags": ["Quantum", "Cryptography", "Security"]},
        {"name": "Automaxis", "founder": "Not publicly listed", "domain": "Trade Tech / SaaS", "description": "Startup profiled by CIE for its work transforming cross-border trade documentation and logistics.", "program_name": "Idea Stage / Seeding Programme", "funding_stage": "Pre-Seed", "investment": "₹10 Lakh", "year": 2021, "tags": ["Logistics", "Trade", "SaaS"]},
        {"name": "CloudWorx", "founder": "Not publicly listed", "domain": "Deep Tech / Cloud Infra", "description": "Raised a ~$139K seed round in Aug 2022 with SucSEED Indovation and IIIT Hyderabad participation for 3D digital twins.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹1.1 Crore", "year": 2020, "tags": ["Digital Twins", "IoT", "AR", "Metaverse"]},
        {"name": "Hirex.ai", "founder": "Not publicly listed", "domain": "HR Tech / AI Recruitment", "description": "Raised a seed round from SucSEED Indovation Fund with CIE participation (Sept 2022) to scale automated audio interviews.", "program_name": "Avishkar Venture Studio", "funding_stage": "Seed", "investment": "₹80 Lakh", "year": 2021, "tags": ["HR Tech", "AI", "Voice Bot"]}
    ]
    
    for s in startups_data:
        p_name = s.pop("program_name")
        p_id = programs_map.get(p_name)
        tags_list = s.pop("tags", [])
        startup = Startup(
            program_id=p_id,
            social_links=json.dumps({"linkedin": "#", "twitter": "#"}),
            tags=json.dumps(tags_list),
            is_featured=(s["name"] in ["Dave.AI", "TakeMe2Space", "Logy.AI", "Saukhyam", "DreamVu"]),
            logo="https://cie.iiit.ac.in/wp-content/uploads/2024/08/WhatsApp-Image-2024-08-09-at-1.50.24-PM.jpeg",
            **s
        )
        db.add(startup)
    db.commit()
    
    print("Seeding events...")
    events_data = [
        {
            "title": "Mentor Cafe 34.0 — Building Technology into Products",
            "venue": "CIE, Vindhya C4, IIIT Hyderabad Campus, Gachibowli, Hyderabad",
            "date": "22 February 2026",
            "time": "15:00 - 17:00",
            "description": "Latest edition of CIE's recurring Mentor Cafe session series, focused on building technology into products that create real market value.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 30,
            "status": "upcoming",
            "tags": json.dumps(["Mentoring", "Product Design", "Ecosystem"])
        },
        {
            "title": "Founders' Round Table — Post-Pandemic Healthcare & Startup Foundations",
            "venue": "CIE, Vindhya C4, IIIT Hyderabad Campus",
            "date": "28 January 2026",
            "time": "14:00 - 16:30",
            "description": "Early-stage founders and investor-mentors discussed customer discovery, product validation, pre-seed experimentation, and funding readiness.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 40,
            "status": "past",
            "tags": json.dumps(["Healthcare", "Validation", "Funding"])
        },
        {
            "title": "eChai AI x SaaS Founders Meetup",
            "venue": "CIE, Vindhya C4, IIIT Hyderabad Campus",
            "date": "23 January 2026",
            "time": "17:30 - 19:30",
            "description": "Founders, builders, operators, and product leaders discussed how AI is transforming the SaaS landscape.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 60,
            "status": "past",
            "tags": json.dumps(["AI", "SaaS", "Networking"])
        },
        {
            "title": "Solvathon 2026",
            "venue": "IIIT Hyderabad Campus, Gachibowli",
            "date": "12 March 2026",
            "time": "36-hour sprint",
            "description": "India's flagship health-tech innovation challenge, run by Apollo Research & Innovations with CIE under the Transforming Healthcare with IT (THIT) initiative; teams built AI clinical-decision tools, voice health assistants, and drug-interaction checkers.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 100,
            "status": "upcoming",
            "tags": json.dumps(["Hackathon", "HealthTech", "AI", "THIT"])
        },
        {
            "title": "CIE Winter 2025 Demo Day",
            "venue": "IIIT Hyderabad Campus",
            "date": "18 December 2025",
            "time": "10:00 - 17:00",
            "description": "13 startups from Avishkar, MedTech, and AIC Social Accelerator pitched to 20+ investors including SucSEED, Hyderabad Angels, Pavestone VC, and Gruhas.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 80,
            "status": "past",
            "tags": json.dumps(["Demo Day", "Pitch", "Investors"])
        },
        {
            "title": "CIE Annual Ecosystem Mixer",
            "venue": "IIIT Hyderabad Campus",
            "date": "18 December 2025",
            "time": "18:00 - 21:00",
            "description": "Year-end networking event bringing together VCs, corporate leaders, faculty, mentors, incubators, accelerators, and startups.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 150,
            "status": "past",
            "tags": json.dumps(["Networking", "Ecosystem", "Mixer"])
        },
        {
            "title": "Gen AI 2.0 Summit",
            "venue": "CIE, Vindhya C4, IIIT Hyderabad Campus",
            "date": "15 April 2025",
            "time": "10:00 - 16:00",
            "description": "Summit on generative AI startups and applications, tied to CIE's Gen AI 2.0 sector docket.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 80,
            "status": "past",
            "tags": json.dumps(["Generative AI", "Summit", "Tech"])
        },
        {
            "title": "Idea Validation Bootcamp",
            "venue": "CIE, Vindhya C4, IIIT Hyderabad Campus",
            "date": "12 June 2025",
            "time": "09:00 - 18:00",
            "description": "Recurring bootcamp helping early-stage founders validate their idea and identify the right market, aligned with CIE's Idea Stage track.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 40,
            "status": "past",
            "tags": json.dumps(["Bootcamp", "Idea Stage", "Validation"])
        },
        {
            "title": "T Health Cafe",
            "venue": "CIE, Vindhya C4, IIIT Hyderabad Campus",
            "date": "20 June 2025",
            "time": "16:00 - 18:00",
            "description": "Healthtech-focused session under CIE's Transforming Healthcare with IT (THIT) initiative.",
            "registration_link": "https://cie.iiit.ac.in/events/",
            "seats": 50,
            "status": "past",
            "tags": json.dumps(["HealthTech", "THIT", "Cafe"])
        }
    ]
    for e in events_data:
        evt = Event(**e)
        db.add(evt)
    db.commit()
    
    print("Seeding resources...")
    resources_data = [
        {
            "title": "Women@ Hyderabad Innovation Directory",
            "file_path": "https://cie.iiit.ac.in/wp-content/uploads/2025/12/WOMEN@-HYDERABAD-INNOVATION-DIRECTORY.pdf",
            "category": "Sector Docket — Women-led Innovation",
            "description": "Comprehensive guide mapping out female founders and women-led innovation ecosystems in Hyderabad.",
            "tags": json.dumps(["Women Entrepreneurs", "Directory", "Hyderabad", "Ecosystem"])
        },
        {
            "title": "Gen AI Startup Docket 2023",
            "file_path": "https://cie.iiit.ac.in/wp-content/uploads/2025/12/GENAI-Startup-2023.pdf",
            "category": "Sector Docket — Generative AI",
            "description": "CIE's analytical overview of generative AI startups, technology, and market models compiled in late 2023.",
            "tags": json.dumps(["Generative AI", "Docket", "Startup List", "Research"])
        },
        {
            "title": "Gen AI 2.0 Docket",
            "file_path": "https://cie.iiit.ac.in/wp-content/uploads/2025/12/Gen-Ai-2.0-Docket.pdf",
            "category": "Sector Docket — Generative AI",
            "description": "Latest sector research on Generative AI startups, infrastructure advancements, and key funding trends.",
            "tags": json.dumps(["Generative AI", "Docket", "Ecosystem", "2025"])
        },
        {
            "title": "Space-Tech Startup Ecosystem in Hyderabad",
            "file_path": "https://cie.iiit.ac.in/wp-content/uploads/2025/12/Space-Tech-Startup-Ecosystem-in-Hyderabad.pdf",
            "category": "Sector Docket — Space Tech",
            "description": "Sector intelligence charting Hyderabad's emerging private space flight and satellite tech startups.",
            "tags": json.dumps(["Space Tech", "Satellites", "ISRO", "Directory"])
        },
        {
            "title": "AI for Lifesciences Startup Docket",
            "file_path": "https://cie.iiit.ac.in/wp-content/uploads/2025/12/AI-for-Lifesciences-Startup-Docket-1.pdf",
            "category": "Sector Docket — AI for Life Sciences",
            "description": "Focus docket detailing how artificial intelligence is being integrated into biotech, therapeutics, and drug discovery.",
            "tags": json.dumps(["AI", "Life Sciences", "HealthTech", "BioTech"])
        },
        {
            "title": "Cybersecurity Startup Ecosystem Hyderabad",
            "file_path": "https://cie.iiit.ac.in/wp-content/uploads/2025/12/Cybersecurity-Startup-Ecosystem-Hyderabad.pdf",
            "category": "Sector Docket — Cybersecurity",
            "description": "Industry overview of cybersecurity companies, innovations, and incubators operating in Hyderabad.",
            "tags": json.dumps(["Cybersecurity", "Network Security", "Docket", "Tech"])
        },
        {
            "title": "Monthly Newsletter — Fostering DeepTech Innovation (Dec 2025)",
            "file_path": "https://cie.iiit.ac.in/monthly-newsletter-december-2025",
            "category": "Newsletter / Brochure",
            "description": "CIE monthly newsletter providing updates on deeptech cohorts, demo days, and incubator highlights.",
            "tags": json.dumps(["Newsletter", "CIE Highlights", "DeepTech", "Demo Day"])
        }
    ]
    for r in resources_data:
        res = Resource(
            downloads=12,
            **r
        )
        db.add(res)
    db.commit()
    
    print("Seeding mentors...")
    mentors_data = [
        {
            "name": "Prof. Ramesh Loganathan",
            "designation": "Professor of Co-Innovation, IIIT Hyderabad",
            "experience": "25+ Years",
            "expertise": json.dumps(["Co-Innovation", "Product Strategy", "Research Commercialization", "Deep Tech"]),
            "linkedin": "https://www.linkedin.com/in/ramesh-loganathan-684a08/",
            "bio": "Heads the CIE incubator hub at IIIT Hyderabad. Expert in helping startups leverage university research, co-create solutions, and scale deep-tech ventures.",
            "mentored_startups": json.dumps(["Dave.AI", "DreamVu", "X Machines"]),
            "rotation_week": 1
        },
        {
            "name": "Dr. Radha Prasad",
            "designation": "Resident Medical Device & HealthTech Consultant",
            "experience": "18+ Years",
            "expertise": json.dumps(["MedTech", "Regulatory Approvals", "Biomedical Devices", "Diagnostics"]),
            "linkedin": "https://www.linkedin.com/",
            "bio": "Resident mentor at OJAS Medtech Incubator. Directs startups on clinical validation pathways, ISO certifications, and BioNEST lab resource utilization.",
            "mentored_startups": json.dumps(["Logy.AI", "Astromeda", "Onward Assist"]),
            "rotation_week": 2
        },
        {
            "name": "Sanjay Jesrani",
            "designation": "Founder & CEO, Go North Ventures",
            "experience": "20+ Years",
            "expertise": json.dumps(["Angel Investment", "Pitching", "Financial Planning", "ScaleUp"]),
            "linkedin": "https://www.linkedin.com/in/sanjayjesrani/",
            "bio": "Charter Member at TiE Hyderabad and active angel investor. Mentors CIE startups on funding readiness, seed equity valuation, and early sales models.",
            "mentored_startups": json.dumps(["Dave.AI", "Saukhyam", "CloudWorx"]),
            "rotation_week": 3
        }
    ]
    for m in mentors_data:
        mnt = Mentor(
            photo="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
            **m
        )
        db.add(mnt)
    db.commit()
    
    print("Seeding YouTube resources...")
    youtube_data = [
        {
            "title": "CIE IIIT Hyderabad: DeepTech Acceleration & Incubation",
            "description": "An introduction to the resources, faculty research labs, and funding channels accessible to founders incubated at IIIT Hyderabad.",
            "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "duration": "10:24",
            "speaker": "Prof. Ramesh Loganathan",
            "category": "Incubation Overview",
            "tags": json.dumps(["Incubation", "IIIT Hyderabad", "Ecosystem", "DeepTech"])
        },
        {
            "title": "Healthcare AI & MedTech Innovations at OJAS",
            "description": "Showcase of healthcare devices, AI dental assistants, and regulatory support systems within the OJAS MedTech BioNEST incubator.",
            "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "duration": "15:45",
            "speaker": "Dr. Radha Prasad",
            "category": "MedTech",
            "tags": json.dumps(["HealthTech", "MedTech", "AI", "OJAS"])
        }
    ]
    for y in youtube_data:
        yt = YouTubeResource(
            thumbnail_url="https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=320&auto=format&fit=crop&q=80",
            **y
        )
        db.add(yt)
    db.commit()
    
    print("Database seeding completed successfully!")
    db.close()

if __name__ == "__main__":
    seed()
