from decimal import Decimal, InvalidOperation
import os
import requests
from django.conf import settings
from django.utils import timezone
from products.models import ProductListing, ProductPriceHistory
from retailers.models import Retailer


def _to_decimal(value, default=Decimal("0.00")):
    if value is None or value == "":
        return default
    try:
        return Decimal(str(value))
    except InvalidOperation:
        return default


def save_pnp_products(items):
    """Saves a list of Pick n Pay products to the database."""
    retailer, _ = Retailer.objects.get_or_create(
        code="PICK_N_PAY",
        defaults={"name": "Pick n Pay"},
    )

    saved_count = 0

    for item in items or []:
        url = (item.get("url") or "").strip()
        cleaned_tail = url.rstrip("/").split("/")[-1] if url else ""

        sku = (
            item.get("code")
            or item.get("sku")
            or item.get("productCode")
            or cleaned_tail
        )
        if not sku:
            continue

        price = _to_decimal(item.get("price"))
        in_stock_raw = item.get("in_stock")
        if in_stock_raw is None:
            in_stock_raw = item.get("inStock", True)

        promotions = item.get("promotions") or []
        is_on_special = bool(item.get("on_promotion") or promotions)

        category_path = item.get("category_path") or []
        category = (
            " > ".join(category_path)
            if isinstance(category_path, list)
            else str(category_path or "")
        )[:150]

        try:
            existing = ProductListing.objects.filter(
                retailer=retailer,
                retailer_product_id=str(sku),
            ).first()

            price_changed = (
                existing is not None and existing.current_price != price
            )
            previous_price = (
                existing.current_price
                if price_changed
                else (existing.previous_price if existing else None)
            )

            product, _ = ProductListing.objects.update_or_create(
                retailer=retailer,
                retailer_product_id=str(sku),
                defaults={
                    "name": (
                        item.get("name")
                        or item.get("productName")
                        or "Unknown Product"
                    )[:255],
                    "brand": (
                        item.get("brand")
                        or item.get("supplier")
                        or "Pick n Pay"
                    )[:150],
                    "category": category,
                    "sku": str(item.get("sku") or item.get("base_code") or "")[:100],
                    "current_price": price,
                    "previous_price": previous_price,
                    "currency": (item.get("currency") or "ZAR")[:3],
                    "is_on_special": is_on_special,
                    "image_url": (
                        item.get("image_url")
                        or item.get("imageUrl")
                        or item.get("image")
                        or ""
                    )[:1000],
                    "product_url": url[:1000],
                    "stock_status": (
                        "in_stock" if bool(in_stock_raw) else "out_of_stock"
                    ),
                    "last_verified": timezone.now(),
                },
            )

            if existing is None or price_changed:
                ProductPriceHistory.objects.create(
                    product=product,
                    price=price,
                    source=retailer.name,
                )

            saved_count += 1

        except Exception as e:
            print(f"   [FAIL] Could not save PNP item ({sku}): {e}")

    return saved_count


def fetch_picknpay_data(query, max_products=5):
    """Fetches Pick n Pay products from Apify."""
    print(f"\n🔎 Searching Apify for Pick n Pay: '{query}'...")

    apify_token = getattr(settings, "APIFY_TOKEN", None) or os.environ.get(
        "APIFY_TOKEN", ""
    )
    if not apify_token:
        print("❌ Pick n Pay search failed: APIFY_TOKEN is not configured.")
        return []

    actor_id = "superslowsloth~picknpay-products"
    api_url = (
        f"https://api.apify.com/v2/acts/{actor_id}/"
        f"run-sync-get-dataset-items"
    )

    payload = {
        "searchTerms": [query],
        "maxItems": max_products,
        "proxyConfiguration": {
            "useApifyProxy": True,
            "apifyProxyGroups": ["RESIDENTIAL"],
            "apifyProxyCountry": "ZA",
        },
    }

    try:
        response = requests.post(
            api_url,
            params={"token": apify_token},
            json=payload,
            timeout=120,
        )
        response.raise_for_status()
        products = response.json()

        if not isinstance(products, list):
            print("❌ Pick n Pay search failed: Unexpected response format.")
            return []

        print(f"✅ Pick n Pay returned {len(products)} products.")
        return products

    except requests.RequestException as e:
        print(f"❌ Pick n Pay search failed (HTTP/network): {e}")
        return []
    except ValueError as e:
        print(f"❌ Pick n Pay search failed (invalid JSON): {e}")
        return []