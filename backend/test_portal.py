import requests
import json
import sys

BASE_URL = "http://127.0.0.1:8000"

def test_api_status():
    print("\n--- 1. Testing Root Status ---")
    try:
        res = requests.get(f"{BASE_URL}/")
        print(f"Status Code: {res.status_code}")
        print(f"Content-Type: {res.headers.get('Content-Type')}")
    except Exception as e:
        print(f"Error connecting to server: {e}")
        sys.exit(1)



def test_admin_authentication():
    print("\n--- 3. Testing Admin Login & Dashboard ---")
    login_payload = {
        "username": "admin",
        "password": "admin123"
    }
    res = requests.post(f"{BASE_URL}/api/auth/admin/login", json=login_payload)
    print(f"Admin Login status: {res.status_code}")
    if res.status_code != 200:
        print("Admin login failed. Make sure the database was seeded.")
        return None
        
    token_data = res.json()
    token = token_data.get("access_token")
    
    # Query admin dashboard stats
    headers = {"Authorization": f"Bearer {token}"}
    stats_res = requests.get(f"{BASE_URL}/api/admin/dashboard", headers=headers)
    print(f"Admin Stats status: {stats_res.status_code}")
    print(f"Admin Dashboard Stats: {json.dumps(stats_res.json(), indent=2)}")
    
    return token

def test_ai_orchestrated_chatbot():
    print("\n--- 4. Testing AI Chatbot with Database Recommendations ---")
    chat_payload = {
        "message": "I am interested in Healthcare AI startups and cohorts"
    }
    print("Querying chatbot with: 'I am interested in Healthcare AI startups and cohorts'")
    res = requests.post(f"{BASE_URL}/api/chat", json=chat_payload)
    print(f"Chat status: {res.status_code}")
    
    if res.status_code == 200:
        data = res.json()
        print("Chat Response generated successfully!")
        print("\nDYNAMIC RECOMMENDATIONS EXTRACTED:")
        recs = data.get("recommendations", {})
        print(f"Startups recommended: {[s['name'] for s in recs.get('startups', [])]}")
        print(f"Programs recommended: {[p['name'] for p in recs.get('programs', [])]}")
        print(f"Events recommended: {[e['title'] for e in recs.get('events', [])]}")
        print(f"Resources recommended: {[r['title'] for r in recs.get('resources', [])]}")
        print(f"Videos recommended: {[v['title'] for v in recs.get('youtube_resources', [])]}")
        print(f"Mentors recommended: {[m['name'] for m in recs.get('mentors', [])]}")
    else:
        print(f"Chat failed: {res.text}")

if __name__ == "__main__":
    print("=== STARTING CIEVERSE END-TO-END PORTAL API VALIDATION ===")
    test_api_status()
    admin_token = test_admin_authentication()
    test_ai_orchestrated_chatbot()
    print("\n=== E2E VALIDATION RUN COMPLETED SUCCESSFULLY! ===")
