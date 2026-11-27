import json
import re
import random
from curl_cffi import requests
from bs4 import BeautifulSoup

# Rotate these to avoid TLS fingerprinting blocks
BROWSER_PROFILES = ["chrome124", "chrome123", "chrome120", "safari17_0"]

def find_product(data):
    if isinstance(data, list):
        for item in data:
            result = find_product(item)
            if result:
                return result
    elif isinstance(data, dict):
        product_type = data.get("@type", [])
        if product_type == "Product" or (isinstance(product_type, list) and "Product" in product_type):
            return data
        for value in data.values():
            result = find_product(value)
            if result:
                return result
    return None


def fetch_makro_product(url, proxy=None):
    browser = random.choice(BROWSER_PROFILES)
    
    # We will try up to 3 times (in case of random network drops)
    for attempt in range(3):
        # Use provided proxy if any, otherwise use local IP
        proxies = {"https": proxy, "http": proxy} if proxy else None
        
        try:
            response = requests.get(
                url,
                impersonate=browser,
                timeout=20,
                proxies=proxies,
                headers={"Accept-Language": "en-ZA,en;q=0.9"},
            )
            
            # If Makro blocks it, break and raise error (Apify will provide fresh URLs)
            if response.status_code != 200 or "/blocked" in response.url:
                raise ValueError(f"Blocked page: {response.url}")
                
            soup = BeautifulSoup(response.text, "html.parser")
            product = None

            scripts = soup.find_all("script", type="application/ld+json")
            for script in scripts:
                content = script.get_text(strip=True)
                if not content:
                    continue
                try:
                    data = json.loads(content)
                except (json.JSONDecodeError, TypeError):
                    continue
                product = find_product(data)
                if product:
                    break

            if not product:
                raise ValueError(f"JSON-LD not found for {url}")

            offer = product.get("offers", {})
            if isinstance(offer, list):
                offer = offer[0] if offer else {}
            if not isinstance(offer, dict):
                offer = {}

            brand = product.get("brand", "")
            if isinstance(brand, dict):
                brand = brand.get("name", "")

            images = product.get("image", [])
            if isinstance(images, str):
                images = [images]

            rating = product.get("aggregateRating", {})
            if not isinstance(rating, dict):
                rating = {}

            seller = offer.get("seller", {})
            if isinstance(seller, dict):
                seller = seller.get("name", "")

            availability = offer.get("availability", "")
            if availability.endswith("InStock"):
                stock_status = "in_stock"
            elif availability.endswith("OutOfStock"):
                stock_status = "out_of_stock"
            elif availability.endswith("LimitedAvailability"):
                stock_status = "limited"
            else:
                stock_status = "unknown"

            return {
                "retailer_product_id": product.get("productID", ""),
                "sku": product.get("sku", ""),
                "barcode": product.get("gtin13", ""),
                "product_name": product.get("name", ""),
                "brand": brand,
                "category": product.get("category", ""),
                "description": product.get("description", ""),
                "price": offer.get("price"),
                "previous_price": None,
                "currency": offer.get("priceCurrency", "ZAR"),
                "image_url": images[0] if images else "",
                "additional_images": images[1:],
                "specifications": {},
                "stock_status": stock_status,
                "stock_quantity": None,
                "average_rating": rating.get("ratingValue"),
                "review_count": rating.get("reviewCount", rating.get("ratingCount", 0)),
                "seller_name": seller or "Makro",
                "product_url": product.get("url", url),
                "is_on_special": False,
            }
            
        except Exception as e:
            # If it's the 3rd attempt, raise the error. Otherwise, loop and retry.
            if attempt == 2:
                raise e
            continue


def discover_product_urls(listing_url, proxy=None, max_links=60):
    """Return product detail URLs found on a Makro listing page."""
    browser = random.choice(BROWSER_PROFILES)

    for attempt in range(3):
        proxies = {"https": proxy, "http": proxy} if proxy else None
        
        try:
            response = requests.get(
                listing_url,
                impersonate=browser,
                timeout=20,
                proxies=proxies,
                headers={"Accept-Language": "en-ZA,en;q=0.9"},
            )
            
            if response.status_code != 200 or "/blocked" in response.url or "Are you a human" in response.text[:3000]:
                raise ValueError(f"Listing page blocked: {listing_url}")

            html = response.text
            links = []
            seen = set()

            def _add(href):
                if not href or "/p/itm" not in href:
                    return
                full = href if href.startswith("http") else "https://www.makro.co.za" + href
                
                if "?pid=" in full:
                    base, rest = full.split("?pid=", 1)
                    pid = rest.split("&")[0]
                    full = f"{base}?pid={pid}"
                elif "&" in full:
                    full = full.split("&")[0]

                if full not in seen:
                    seen.add(full)
                    links.append(full)

            soup = BeautifulSoup(html, "html.parser")
            for a in soup.find_all("a", href=True):
                _add(a["href"])
                if len(links) >= max_links:
                    return links

            pattern = re.compile(
                r'(?:https?:\\?/\\?/www\.makro\.co\.za)?'
                r'(/[A-Za-z0-9\-_%]+/p/itm[0-9a-fA-F]+(?:\?pid=[A-Za-z0-9]+)?)'
            )
            for match in pattern.finditer(html):
                path = match.group(1).replace("\\/", "/")
                _add(path)
                if len(links) >= max_links:
                    break

            return links
            
        except Exception as e:
            if attempt == 2:
                raise e
            continue