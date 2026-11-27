from decimal import Decimal, InvalidOperation
import os
import requests
from django.conf import settings
from django.utils import timezone
from products.models import ProductListing, ProductPriceHistory
from retailers.models import Retailer


def _to_decimal(value, default=None):
    if value is None or value == "":
        return default
    cleaned = str(value).replace("R", "").replace(",", "").strip()
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return default


def _infer_brand(item, title):
    explicit = (item.get("brand") or "").strip()
    if explicit:
        return explicit[:150]

    known_brands = [
        "Clover",
        "Darling",
        "Fair Cape",
        "Crystal Valley",
        "Parmalat",
        "Woodlands",
        "Checkers",
    ]
    lower_title = (title or "").lower()
    for candidate in known_brands:
        if candidate.lower() in lower_title:
            return candidate[:150]

    return "Checkers"


def _extract_checkers_promotions(item):
    promos = []

    promo_text = (item.get("promoText") or item.get("promotionText") or "").strip()
    if promo_text:
        promos.append(promo_text)

    member_raw = (
        item.get("xtraSavingsPrice")
        if item.get("xtraSavingsPrice") is not None
        else item.get("memberPrice")
    )
    member_price = _to_decimal(member_raw)
    member_program = (item.get("memberProgram") or "Xtra Savings").strip()

    if member_price is not None:
        label = f"{member_program}: R{member_price}"
        if label not in promos:
            promos.append(label)

    for offer in item.get("offers") or []:
        if not isinstance(offer, dict):
            continue
        text = (offer.get("text") or offer.get("description") or "").strip()
        if text and text not in promos:
            promos.append(text)

    return promos, member_price


def _resolve_stock_status(item):
    raw_in_stock = item.get("inStock")
    if raw_in_stock is True:
        return "in_stock"
    if raw_in_stock is False:
        return "out_of_stock"

    stock_level = str(item.get("stockLevel") or "").strip().lower()
    if stock_level in ("out_of_stock", "out of stock", "unavailable", "none"):
        return "out_of_stock"
    if stock_level in ("low_stock", "low stock", "limited"):
        return "limited"

    return "in_stock"


def save_checkers_products(items):
    """Saves a list of Checkers items to the database, including Xtra Savings & promos."""
    retailer, _ = Retailer.objects.get_or_create(
        code="CHECKERS",
        defaults={"name": "Checkers"},
    )
    saved_count = 0
    field_names = {f.name for f in ProductListing._meta.get_fields()}

    for item in items or []:
        url = (item.get("url") or "").strip()
        cleaned_tail = url.rstrip("/").split("/")[-1] if url else ""

        product_code = (
            item.get("productCode")
            or item.get("productId")
            or item.get("sku")
            or cleaned_tail
        )
        if not product_code:
            continue

        base_price = _to_decimal(item.get("price"), default=Decimal("0.00"))
        regular_price = _to_decimal(item.get("regularPrice"))
        promotions, member_price = _extract_checkers_promotions(item)

        is_on_special = bool(
            item.get("isDeal")
            or item.get("onSale")
            or bool(promotions)
            or (member_price is not None and member_price < base_price)
        )

        if (
            member_price is not None
            and member_price > Decimal("0.00")
            and member_price < base_price
        ):
            current_price = member_price
            previous_price = base_price
        elif regular_price is not None and regular_price > base_price:
            current_price = base_price
            previous_price = regular_price
        else:
            current_price = base_price
            previous_price = regular_price

        title = (item.get("title") or item.get("name") or "Unknown Product").strip()
        brand = _infer_brand(item, title)
        size = (item.get("size") or item.get("packSize") or "").strip()
        display_name = title[:255]

        barcode = ""
        if item.get("gtin"):
            barcode = str(item["gtin"]).strip()
        elif isinstance(item.get("barcodes"), list) and item["barcodes"]:
            barcode = str(item["barcodes"][0]).strip()

        stock_status = _resolve_stock_status(item)

        try:
            existing = ProductListing.objects.filter(
                retailer=retailer,
                retailer_product_id=str(product_code),
            ).first()

            price_changed = (
                existing is not None and existing.current_price != current_price
            )

            if previous_price is None and price_changed:
                previous_price = existing.current_price
            elif previous_price is None and existing is not None:
                previous_price = existing.previous_price

            defaults = {
                "name": display_name,
                "brand": brand,
                "current_price": current_price,
                "previous_price": previous_price,
                "is_on_special": is_on_special,
                "image_url": (item.get("imageUrl") or item.get("image_url") or "")[:1000],
                "product_url": url[:1000],
                "stock_status": stock_status,
                "last_verified": timezone.now(),
            }

            if "sku" in field_names:
                defaults["sku"] = str(item.get("sku") or product_code)[:100]
            if "barcode" in field_names and barcode:
                defaults["barcode"] = barcode[:100]
            if "size" in field_names and size:
                defaults["size"] = size[:50]
            if "promotions" in field_names:
                defaults["promotions"] = promotions
            if "promo_label" in field_names:
                defaults["promo_label"] = ", ".join(promotions)[:255]
            if "discount_percentage" in field_names:
                if (
                    previous_price is not None
                    and previous_price > current_price
                    and previous_price > Decimal("0.00")
                ):
                    pct = ((previous_price - current_price) / previous_price) * Decimal("100")
                    defaults["discount_percentage"] = pct.quantize(Decimal("0.1"))
                else:
                    defaults["discount_percentage"] = Decimal("0.0")

            product, _ = ProductListing.objects.update_or_create(
                retailer=retailer,
                retailer_product_id=str(product_code),
                defaults=defaults,
            )

            if existing is None or price_changed:
                ProductPriceHistory.objects.create(
                    product=product,
                    price=current_price,
                    source=retailer.name,
                )

            if promotions:
                print(
                    f"   [DEAL] {display_name} — {', '.join(promotions)} "
                    f"(R{current_price}, shelf R{base_price})"
                )

            saved_count += 1

        except Exception as e:
            print(f"   [FAIL] Could not save Checkers item ({product_code}): {e}")

    return saved_count


def fetch_checkers_data(query, max_products=20, location="8001", deals_only=False):
    """Fetches Checkers products and Xtra Savings deals from Apify without saving to DB."""
    print(f"\n🔎 Searching Apify for Checkers: '{query}' (location={location})...")

    apify_token = getattr(settings, "APIFY_TOKEN", None) or os.environ.get(
        "APIFY_TOKEN", ""
    )
    if not apify_token:
        print("❌ Checkers search failed: APIFY_TOKEN is not configured.")
        return []

    actor_id = (
        getattr(settings, "CHECKERS_APIFY_ACTOR_ID", None)
        or os.environ.get("CHECKERS_APIFY_ACTOR_ID", "")
        or "EppkyGfnxRRgDYEmc"
    )
    api_url = (
        f"https://api.apify.com/v2/acts/{actor_id}/"
        f"run-sync-get-dataset-items"
    )

    payload = {
        "banner": "checkers",
        "dealsOnly": bool(deals_only),
        "includeDetails": False,
        "includeUnpriced": False,
        "locations": [str(location)],
        "maxItems": max_products,
        "maxItemsPerSearch": max_products,
        "priceMode": "store",
        "searchTerms": [query],
        "proxyConfiguration": {
            "useApifyProxy": True,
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
        data = response.json()

        if not isinstance(data, list):
            print("❌ Checkers search failed: Unexpected response format.")
            return []

        print(f"✅ Checkers returned {len(data)} products.")
        return data

    except requests.RequestException as e:
        print(f"❌ Checkers search failed (HTTP/network): {e}")
        return []
    except ValueError as e:
        print(f"❌ Checkers search failed (invalid JSON): {e}")
        return []