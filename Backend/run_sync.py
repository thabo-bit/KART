import time
from retailers.makro.services import sync_makro_listing

LISTING_URLS = [
    "https://www.makro.co.za/food-products/pr?sid=eat",
    "https://www.makro.co.za/beverages/pr?sid=eat,egr",
    "https://www.makro.co.za/household-beauty/pr?sid=eat,hpc",
    "https://www.makro.co.za/personal-baby-care/pr?sid=eat,hpc,pbc",
    "https://www.makro.co.za/baby-toddlers-books/pr?sid=eat,btb",
    "https://www.makro.co.za/home-furniture/pr?sid=eat,haf"
]

total_saved = 0
total_failed = 0

for i, url in enumerate(LISTING_URLS, start=1):
    print(f"\n=======================================================")
    print(f"--- SCRAPING CATEGORY {i}/{len(LISTING_URLS)}: {url} ---")
    print(f"=======================================================\n")
    
    try:
        summary = sync_makro_listing(url, max_products=40)
        
        total_saved += summary["saved"]
        total_failed += summary["failed"]
        
        print(f"\n--> Category {i} Finished. Saved: {summary['saved']}, Failed: {summary['failed']}")
        
        print("Waiting 15 seconds before moving to the next category...")
        time.sleep(15)
        
    except Exception as e:
        print(f"\n--> Category {i} FAILED completely: {e}")

print("\n=======================================================")
print(f"=== ALL DONE! Total Saved: {total_saved}, Total Failed: {total_failed} ===")
print("=======================================================")