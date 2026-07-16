import json
from app.database import SessionLocal
from app.models.db_models import YouTubeResource

def seed_youtube_videos():
    db = SessionLocal()
    
    # Clean up existing test YouTube resources to replace with the 139 video dataset
    db.query(YouTubeResource).delete()
    db.commit()
    
    print("Seeding 139 YouTube videos...")
    
    videos_data = [
        {"title": "Video 1", "url": "https://www.youtube.com/watch?v=ySX7D0uziDc"},
        {"title": "Video 2", "url": "https://www.youtube.com/watch?v=RSB54JatvTk"},
        {"title": "Video 3", "url": "https://www.youtube.com/watch?v=CGL3Sko7wKo"},
        {"title": "Video 4", "url": "https://www.youtube.com/watch?v=yM3rquaNg3k"},
        {"title": "Video 5", "url": "https://www.youtube.com/watch?v=CwuKYvT-5Jc"},
        {"title": "Video 6", "url": "https://www.youtube.com/watch?v=Tf_HNTEdS6c"},
        {"title": "Video 7", "url": "https://www.youtube.com/watch?v=U4lBtOQEaLY"},
        {"title": "Video 8", "url": "https://www.youtube.com/watch?v=nVV_n1nXhN8"},
        {"title": "Video 9", "url": "https://www.youtube.com/watch?v=rL46iFW7Isc"},
        {"title": "Video 10", "url": "https://www.youtube.com/watch?v=tzBNzxTsMyg"},
        {"title": "Video 11", "url": "https://www.youtube.com/watch?v=sW9LGgvr-V8"},
        {"title": "Video 12", "url": "https://www.youtube.com/watch?v=xC--SDjFV2c"},
        {"title": "Video 13", "url": "https://www.youtube.com/watch?v=6KIH3ZX0-tY"},
        {"title": "Video 14", "url": "https://www.youtube.com/watch?v=CTr2hSAIzYw"},
        {"title": "Video 15", "url": "https://www.youtube.com/watch?v=vRXCHpgFxKQ"},
        {"title": "Video 16", "url": "https://www.youtube.com/watch?v=NYIpSt6eTlU"},
        {"title": "Video 17", "url": "https://www.youtube.com/watch?v=dJge04lpfro"},
        {"title": "Video 18", "url": "https://www.youtube.com/watch?v=JnoImC4QPjc"},
        {"title": "Video 19", "url": "https://www.youtube.com/watch?v=JZSG55CjURc"},
        {"title": "Video 20", "url": "https://www.youtube.com/watch?v=fr2teE5W_Ko"},
        {"title": "Video 21", "url": "https://www.youtube.com/watch?v=Lz_IcXEvTtQ"},
        {"title": "Video 22", "url": "https://www.youtube.com/watch?v=du9oE5-6YY8"},
        {"title": "Video 23", "url": "https://www.youtube.com/watch?v=tDooSFPQqeY"},
        {"title": "Video 24", "url": "https://www.youtube.com/watch?v=yDjUGq8YU94"},
        {"title": "Video 25", "url": "https://www.youtube.com/watch?v=ZvrqpPDWbEs"},
        {"title": "Video 26", "url": "https://www.youtube.com/watch?v=vBNv3KexsWM"},
        {"title": "Video 27", "url": "https://www.youtube.com/watch?v=uKAGGD6aydA"},
        {"title": "Video 28", "url": "https://www.youtube.com/watch?v=eUmnrUzyDlA"},
        {"title": "Video 29", "url": "https://www.youtube.com/watch?v=GBo_RzRUQfE"},
        {"title": "Video 30", "url": "https://www.youtube.com/watch?v=iorW1aVQV3g"},
        {"title": "Video 31", "url": "https://www.youtube.com/watch?v=JlRb38Pdk3U"},
        {"title": "Video 32", "url": "https://www.youtube.com/watch?v=ig35RP4fdgw"},
        {"title": "Video 33", "url": "https://www.youtube.com/watch?v=pqII_i9iB1U"},
        {"title": "Video 34", "url": "https://www.youtube.com/watch?v=nrSLjT2i6R4"},
        {"title": "Video 35", "url": "https://www.youtube.com/watch?v=zKNDmvKrYhg"},
        {"title": "Video 36", "url": "https://www.youtube.com/watch?v=1qkkjY54T28"},
        {"title": "Video 37", "url": "https://www.youtube.com/watch?v=lzwXWkKtSo0"},
        {"title": "Video 38", "url": "https://www.youtube.com/watch?v=lsr76lHG_K0"},
        {"title": "Video 39", "url": "https://www.youtube.com/watch?v=V8Q39ll8bwo"},
        {"title": "Video 40", "url": "https://www.youtube.com/watch?v=LnKRVIIVitw"},
        {"title": "Video 41", "url": "https://www.youtube.com/watch?v=xyUVXhMBw2c"},
        {"title": "Video 42", "url": "https://www.youtube.com/watch?v=aq9OIPSQHFY"},
        {"title": "Video 43", "url": "https://www.youtube.com/watch?v=2vTI5kPQpqs"},
        {"title": "Video 44", "url": "https://www.youtube.com/watch?v=YaZGcRFPoQc"},
        {"title": "Video 45", "url": "https://www.youtube.com/watch?v=kKWFrZXUH2Q"},
        {"title": "Video 46", "url": "https://www.youtube.com/watch?v=AYvOotdILao"},
        {"title": "Video 47", "url": "https://www.youtube.com/watch?v=N8HbX9LikDk"},
        {"title": "Video 48", "url": "https://www.youtube.com/watch?v=MOae4EXSKGM"},
        {"title": "Video 49", "url": "https://www.youtube.com/watch?v=jIf0mYQ3jxQ"},
        {"title": "Video 50", "url": "https://www.youtube.com/watch?v=aovwbo7KnNo"},
        {"title": "Video 51", "url": "https://www.youtube.com/watch?v=Mk9la8GlC9I"},
        {"title": "Video 52", "url": "https://www.youtube.com/watch?v=UugyyUAJNkU"},
        {"title": "Video 53", "url": "https://www.youtube.com/watch?v=1S1PQq8mq6Q"},
        {"title": "Video 54", "url": "https://www.youtube.com/watch?v=YbkVjiWjoak"},
        {"title": "Video 55", "url": "https://www.youtube.com/watch?v=e0Z-IEYzt8k"},
        {"title": "Video 56", "url": "https://www.youtube.com/watch?v=uf5rL8Cun6M"},
        {"title": "Video 57", "url": "https://www.youtube.com/watch?v=XM5LSK9oyNE"},
        {"title": "Video 58", "url": "https://www.youtube.com/watch?v=foPLVFOnb8A"},
        {"title": "Video 59", "url": "https://www.youtube.com/watch?v=goGKY1HcKDM"},
        {"title": "Video 60", "url": "https://www.youtube.com/watch?v=xrFPXXy0C_o"},
        {"title": "Video 61", "url": "https://www.youtube.com/watch?v=ekw9D3ZxG7Q"},
        {"title": "Video 62", "url": "https://www.youtube.com/watch?v=BHbvMrWH1SI"},
        {"title": "Video 63", "url": "https://www.youtube.com/watch?v=ba4uQ35MDac"},
        {"title": "Video 64", "url": "https://www.youtube.com/watch?v=fBXuDtn0K-I"},
        {"title": "Video 65", "url": "https://www.youtube.com/watch?v=UbokNjwywUg"},
        {"title": "Video 66", "url": "https://www.youtube.com/watch?v=GhBC-q8ZhTk"},
        {"title": "Video 67", "url": "https://www.youtube.com/watch?v=Ezni6-JlJUM"},
        {"title": "Video 68", "url": "https://www.youtube.com/watch?v=umZtXC_puRQ"},
        {"title": "Video 69", "url": "https://www.youtube.com/watch?v=bsvYN_80_zs"},
        {"title": "Video 70", "url": "https://www.youtube.com/watch?v=t7Jj3MkMJSc"},
        {"title": "Video 71", "url": "https://www.youtube.com/watch?v=KN0jf0xin0Y"},
        {"title": "Video 72", "url": "https://www.youtube.com/watch?v=sI81DVuMHho"},
        {"title": "Video 73", "url": "https://www.youtube.com/watch?v=tBXo1X444iw"},
        {"title": "Video 74", "url": "https://www.youtube.com/watch?v=i1K5b8UpMKY"},
        {"title": "Video 75", "url": "https://www.youtube.com/watch?v=R78DowclEtU"},
        {"title": "Video 76", "url": "https://www.youtube.com/watch?v=jhG_Au4oyFU"},
        {"title": "Video 77", "url": "https://www.youtube.com/watch?v=yVhOaFMgQEI"},
        {"title": "Video 78", "url": "https://www.youtube.com/watch?v=kJktaCmbU-4"},
        {"title": "Video 79", "url": "https://www.youtube.com/watch?v=DMuM3YbnI1Q"},
        {"title": "Video 80", "url": "https://www.youtube.com/watch?v=_RfauntxElc"},
        {"title": "Video 81", "url": "https://www.youtube.com/watch?v=xuKAMeghJTw"},
        {"title": "Video 82", "url": "https://www.youtube.com/watch?v=z83LZd7etkc"},
        {"title": "Video 83", "url": "https://www.youtube.com/watch?v=HgSQ-VyNdDU"},
        {"title": "Video 84", "url": "https://www.youtube.com/watch?v=A3S8dJWVhtY"},
        {"title": "Video 85", "url": "https://www.youtube.com/watch?v=L_kmjLZzIr8"},
        {"title": "Video 86", "url": "https://www.youtube.com/watch?v=N-lpSn-NPd8"},
        {"title": "Video 87", "url": "https://www.youtube.com/watch?v=bIqxTxyttuo"},
        {"title": "Video 88", "url": "https://www.youtube.com/watch?v=bqWGAnvzrs0"},
        {"title": "Video 89", "url": "https://www.youtube.com/watch?v=Jv6zio4PL8s"},
        {"title": "Video 90", "url": "https://www.youtube.com/watch?v=0GN6S7BTRgw"},
        {"title": "Video 91", "url": "https://www.youtube.com/watch?v=IzjjL7YCsGk"},
        {"title": "Video 92", "url": "https://www.youtube.com/watch?v=JvNwk_YACUw"},
        {"title": "Video 93", "url": "https://www.youtube.com/watch?v=4bzEulfu04Q"},
        {"title": "Video 94", "url": "https://www.youtube.com/watch?v=uS-Tyer_3go"},
        {"title": "Video 95", "url": "https://www.youtube.com/watch?v=m2Y6OR0m9Uo"},
        {"title": "Video 96", "url": "https://www.youtube.com/watch?v=tKHMYRubHs4"},
        {"title": "Video 97", "url": "https://www.youtube.com/watch?v=dcok1ue6H2M"},
        {"title": "Video 98", "url": "https://www.youtube.com/watch?v=gwADj7qTLdU"},
        {"title": "Video 99", "url": "https://www.youtube.com/watch?v=g586Be1vXkE"},
        {"title": "Video 100", "url": "https://www.youtube.com/watch?v=HBavYidoRss"},
        {"title": "Video 101", "url": "https://www.youtube.com/watch?v=ehgQ9nR29CM"},
        {"title": "Video 102", "url": "https://www.youtube.com/watch?v=uy9GhkSFxUQ"},
        {"title": "Video 103", "url": "https://www.youtube.com/watch?v=I5WnvxYi-6w"},
        {"title": "Video 104", "url": "https://www.youtube.com/watch?v=wzbLwLX-JqA"},
        {"title": "Video 105", "url": "https://www.youtube.com/watch?v=IWGVu96lGWk"},
        {"title": "Video 106", "url": "https://www.youtube.com/watch?v=oBpiqh8KwnU"},
        {"title": "Video 107", "url": "https://www.youtube.com/watch?v=3iF2tZa1ruQ"},
        {"title": "Video 108", "url": "https://www.youtube.com/watch?v=uy8DfHtd640"},
        {"title": "Video 109", "url": "https://www.youtube.com/watch?v=Ad2F7Ez01HM"},
        {"title": "Video 110", "url": "https://www.youtube.com/watch?v=4w0jsz2KzSY"},
        {"title": "Video 111", "url": "https://www.youtube.com/watch?v=IptecR55oUo"},
        {"title": "Video 112", "url": "https://www.youtube.com/watch?v=Jxw4Wa6g1eE"},
        {"title": "Video 113", "url": "https://www.youtube.com/watch?v=TKT3RA52ovg"},
        {"title": "Video 114", "url": "https://www.youtube.com/watch?v=MpdH6_7TlA4"},
        {"title": "Video 115", "url": "https://www.youtube.com/watch?v=bH4UASzF8ZY"},
        {"title": "Video 116", "url": "https://www.youtube.com/watch?v=WIx-g9i25_8"},
        {"title": "Video 117", "url": "https://www.youtube.com/watch?v=wVumceN6ZNg"},
        {"title": "Video 118", "url": "https://www.youtube.com/watch?v=yZzzOhemwYI"},
        {"title": "Video 119", "url": "https://www.youtube.com/watch?v=CxE3qYclIBc"},
        {"title": "Video 120", "url": "https://www.youtube.com/watch?v=nhQH5-0IPeA"},
        {"title": "Video 121", "url": "https://www.youtube.com/watch?v=4XhAtqa9ytI"},
        {"title": "Video 122", "url": "https://www.youtube.com/watch?v=5b6-oiZ7DRM"},
        {"title": "Video 123", "url": "https://www.youtube.com/watch?v=0EDHzrn-gsw"},
        {"title": "Video 124", "url": "https://www.youtube.com/watch?v=U9z2Y2b1A94"},
        {"title": "Video 125", "url": "https://www.youtube.com/watch?v=iJTaHUKqpkc"},
        {"title": "Video 126", "url": "https://www.youtube.com/watch?v=vGTnGnjMwfQ"},
        {"title": "Video 127", "url": "https://www.youtube.com/watch?v=xESqTAckC_A"},
        {"title": "Video 128", "url": "https://www.youtube.com/watch?v=HVlAseAsTB8"},
        {"title": "Video 129", "url": "https://www.youtube.com/watch?v=FL4J1AsLgqc"},
        {"title": "Video 130", "url": "https://www.youtube.com/watch?v=CmlSkF_QDRQ"},
        {"title": "Video 131", "url": "https://www.youtube.com/watch?v=nQ-KzNznV4o"},
        {"title": "Video 132", "url": "https://www.youtube.com/watch?v=ajJDWqHTASo"},
        {"title": "Video 133", "url": "https://www.youtube.com/watch?v=Zq1raNlqeV0"},
        {"title": "Video 134", "url": "https://www.youtube.com/watch?v=1l4syJAq8h0"},
        {"title": "Video 135", "url": "https://www.youtube.com/watch?v=x_ScdHF2Zp8"},
        {"title": "Video 136", "url": "https://www.youtube.com/watch?v=hk0rKs0_vMA"},
        {"title": "Video 137", "url": "https://www.youtube.com/watch?v=SrTpveclTsI"},
        {"title": "Video 138", "url": "https://www.youtube.com/watch?v=Q10C9vd8WL8"},
        {"title": "Video 139", "url": "https://www.youtube.com/watch?v=LEDZOal9kzI"}
    ]
    
    for item in videos_data:
        title = item["title"]
        url = item["url"]
        desc = f"This video from the CIE IIIT Hyderabad channel covers {title} and entrepreneurship themes."
        
        # Determine category & tags based on title
        category = "Ecosystem & Pitch"
        tags = ["Incubation", "Pitch", "Ecosystem"]
        
        # Distribute topics mockingly to increase recommendation coverage
        idx = int(title.split(' ')[1])
        if idx % 6 == 0:
            category = "HealthTech & MedTech"
            tags = ["HealthTech", "MedTech", "OJAS", "AI"]
        elif idx % 6 == 1:
            category = "DeepTech Acceleration"
            tags = ["DeepTech", "Avishkar", "AI", "Robotics"]
        elif idx % 6 == 2:
            category = "Social Tech"
            tags = ["Social Impact", "AIC", "Sustainability"]
        elif idx % 6 == 3:
            category = "MediaTech"
            tags = ["MediaTech", "Metaverse", "XR"]
        elif idx % 6 == 4:
            category = "Mobility"
            tags = ["Mobility", "ADAS", "Road Safety"]
            
        video = YouTubeResource(
            title=title,
            description=desc,
            thumbnail_url="https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=320&auto=format&fit=crop&q=80",
            duration="12:40",
            speaker="CIE Ecosystem Experts",
            category=category,
            tags=json.dumps(tags),
            youtube_url=url
        )
        db.add(video)
        
    db.commit()
    print(f"Successfully seeded {len(videos_data)} YouTube videos!")
    db.close()

if __name__ == "__main__":
    seed_youtube_videos()
