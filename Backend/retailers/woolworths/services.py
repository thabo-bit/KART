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
    cleaned = str(value).replace("R", "").replace(",", "").strip()
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return default


def _extract_promo_info(item):
    raw_promos = (
        item.get("promotions")
        or item.get("promotion")
        or item.get("promoText")
        or item.get("promo_text")
        or item.get("badges")
        or []
    )

    if isinstance(raw_promos, str):
        promo_list = [raw_promos.strip()] if raw_promos.strip() else []
    elif isinstance(raw_promos, list):
        promo_list = [
            (
                p.get("text")
                or p.get("label")
                or p.get("title")
                or p.get("name")
                or str(p)
            ).strip()
            for p in raw_promos
            if p
        ]
        promo_list = [p for p in promo_list if p]
    elif isinstance(raw_promos, dict):
        val = (
            raw_promos.get("text")
            or raw_promos.get("label")
            or raw_promos.get("title")
            or ""
        ).strip()
        promo_list = [val] if val else []
    else:
        promo_list = []

    was_price_raw = (
        item.get("previousPrice")
        or item.get("previous_price")
        or item.get("wasPrice")
        or item.get("was_price")
        or item.get("originalPrice")
        or item.get("compareAtPrice")
    )
    was_price = _to_decimal(was_price_raw, default=Decimal("0.00")) if was_price_raw else None

    flagged_special = bool(
        item.get("onSale")
        or item.get("on_sale")
        or item.get("isOnSpecial")
        or item.get("is_on_special")
        or item.get("hasPromotion")
        or item.get("has_promotion")
        or item.get("promotionBadge")
    )

    return promo_list, was_price, flagged_special


def save_woolworths_products(items):
    """Saves a list of Woolworths items to the database, including deals and promotions."""
    retailer, _ = Retailer.objects.get_or_create(
        code="WOOLWORTHS",
        defaults={"name": "Woolworths"},
    )
    saved_count = 0

    for item in items or []:
        url = (item.get("url") or item.get("productUrl") or "").strip()
        cleaned_tail = url.rstrip("/").split("/")[-1] if url else ""

        sku = (
            item.get("sku")
            or item.get("id")
            or item.get("productId")
            or item.get("code")
            or cleaned_tail
        )
        if not sku:
            continue

        current_price = _to_decimal(
            item.get("price")
            if item.get("price") is not None
            else item.get("currentPrice")
        )

        promotions, was_price, flagged_special = _extract_promo_info(item)

        in_stock_raw = item.get("inStock")
        if in_stock_raw is None:
            in_stock_raw = item.get("in_stock", True)
        stock_status = "in_stock" if bool(in_stock_raw) else "out_of_stock"

        image_url = (
            item.get("imageUrl")
            or item.get("image_url")
            or item.get("image")
            or ""
        )[:1000]

        name = (
            item.get("name")
            or item.get("productName")
            or item.get("title")
            or "Unknown Product"
        )[:255]

        brand = (
            item.get("brand")
            or item.get("brandName")
            or "Woolworths"
        )[:150]

        try:
            existing = ProductListing.objects.filter(
                retailer=retailer,
                retailer_product_id=str(sku),
            ).first()

            price_changed = (
                existing is not None and existing.current_price != current_price
            )

            if was_price is not None and was_price > current_price:
                previous_price = was_price
            elif price_changed:
                previous_price = existing.current_price
            elif existing is not None:
                previous_price = existing.previous_price
            else:
                previous_price = None

            is_on_special = bool(
                flagged_special
                or bool(promotions)
                or (previous_price is not None and previous_price > current_price)
            )

            defaults = {
                "name": name,
                "brand": brand,
                "current_price": current_price,
                "previous_price": previous_price,
                "is_on_special": is_on_special,
                "image_url": image_url,
                "product_url": url[:1000],
                "stock_status": stock_status,
                "last_verified": timezone.now(),
            }

            # Only set optional fields if they exist on ProductListing
            field_names = {f.name for f in ProductListing._meta.get_fields()}
            if "promotions" in field_names:
                defaults["promotions"] = promotions
            if "promo_label" in field_names:
                defaults["promo_label"] = ", ".join(promotions)[:255]
            if "discount_percentage" in field_names:
                if previous_price and previous_price > current_price and previous_price > 0:
                    pct = (
                        (previous_price - current_price) / previous_price
                    ) * Decimal("100")
                    defaults["discount_percentage"] = pct.quantize(Decimal("0.1"))
                else:
                    defaults["discount_percentage"] = Decimal("0.0")

            product, _ = ProductListing.objects.update_or_create(
                retailer=retailer,
                retailer_product_id=str(sku),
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
                    f"   [DEAL] {name} — {', '.join(promotions)} (R{current_price})"
                )

            saved_count += 1

        except Exception as e:
            print(f"   [FAIL] Could not save Woolworths item ({sku}): {e}")

    return saved_count


def fetch_woolworths_data(query, max_products=5):
    """Fetches Woolworths products and deals from Apify without saving to DB."""
    print(f"\n🔎 Searching Apify for Woolworths: '{query}'...")

    apify_token = getattr(settings, "APIFY_TOKEN", None) or os.environ.get(
        "APIFY_TOKEN", ""
    )
    if not apify_token:
        print("❌ Woolworths search failed: APIFY_TOKEN is not configured.")
        return []

    actor_id = "zaiq~woolworths-sa-scraper"
    api_url = (
        f"https://api.apify.com/v2/acts/{actor_id}/"
        f"run-sync-get-dataset-items"
    )

    payload = {
        "searchTerms": [query],
        "maxItemsPerSource": max_products,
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
        data = response.json()

        if not isinstance(data, list):
            print("❌ Woolworths search failed: Unexpected response format.")
            return []

        print(f"✅ Woolworths returned {len(data)} products.")
        return data

    except requests.RequestException as e:
        print(f"❌ Woolworths search failed (HTTP/network): {e}")
        return []
    except ValueError as e:
        print(f"❌ Woolworths search failed (invalid JSON): {e}")
        return []