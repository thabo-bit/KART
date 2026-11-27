from decimal import Decimal, InvalidOperation
import os
import re
import time
from typing import Any
from urllib.parse import quote_plus, urlparse

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from products.models import ProductListing, ProductPriceHistory
from retailers.models import Retailer


ACTOR_ID = "hexagone-data~shoprite-scraper"
ANAKIN_ACTION_ID = "act_shoprite_co_za_product_detail_ssr"

DEFAULT_CATEGORY_URL = (
    "https://www.shoprite.co.za/department/"
    "food-cupboard/breakfast-cereals-porridge-and-pap-2-"
    "67075db7ff98781136400739"
)


def _get_apify_token() -> str:
    token = (
        getattr(settings, "APIFY_TOKEN", None)
        or getattr(settings, "APIFY_API_TOKEN", None)
        or os.getenv("APIFY_TOKEN")
        or os.getenv("APIFY_API_TOKEN")
        or ""
    )
    return token.strip()


def _get_anakin_api_key() -> str:
    key = (
        getattr(settings, "ANAKIN_API_KEY", None)
        or os.getenv("ANAKIN_API_KEY")
        or ""
    )
    return key.strip()


def _to_decimal(value: Any, default: Decimal | None = None) -> Decimal | None:
    if value is None or value == "":
        return default
    if isinstance(value, Decimal):
        return value
    if isinstance(value, (int, float)):
        return Decimal(str(value))
    cleaned = re.sub(r"[^\d.]", "", str(value).replace(",", ""))
    if not cleaned:
        return default
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return default


def _get_or_create_shoprite_retailer() -> Retailer:
    retailer, _ = Retailer.objects.get_or_create(
        code="SHOPRITE",
        defaults={
            "name": "Shoprite",
            "website": "https://www.shoprite.co.za",
        },
    )
    if not retailer.name:
        retailer.name = "Shoprite"
        retailer.save(update_fields=["name"])
    return retailer


def _resolve_stock_status(item: dict[str, Any]) -> str:
    stock = item.get("inStock")
    if stock is True:
        return "in_stock"
    if stock is False:
        return "out_of_stock"
    return "unknown"


def fetch_shoprite_data(
    query: str | None = None,
    max_products: int = 20,
    search_term: str | None = None,
    category_url: str | None = None,
    timeout: int = 180,
) -> list[dict[str, Any]]:
    """Fetch Shoprite products from Apify using a search query or category URL."""
    effective_query = (query or search_term or "").strip()
    target_url = (category_url or "").strip()

    if effective_query:
        target_url = (
            "https://www.shoprite.co.za/search?Search="
            + quote_plus(effective_query)
        )
    elif not target_url:
        target_url = DEFAULT_CATEGORY_URL

    print(
        f"\n🔎 Searching Apify for Shoprite: "
        f"'{effective_query or target_url}'..."
    )

    token = _get_apify_token()
    if not token:
        print(
            "[WARN] Neither APIFY_TOKEN nor APIFY_API_TOKEN is set; skipping Shoprite scrape."
        )
        return []

    api_url = (
        f"https://api.apify.com/v2/acts/{ACTOR_ID}/"
        "run-sync-get-dataset-items"
    )

    payload = {
        "maxItems": max(1, int(max_products)),
        "startUrls": [{"url": target_url}],
        "proxyConfiguration": {
            "useApifyProxy": False,
        },
    }

    try:
        response = requests.post(
            api_url,
            params={"token": token},
            json=payload,
            timeout=timeout,
        )

        if response.status_code != 200:
            print("\n========== SHOPRITE APIFY ERROR ==========")
            print("HTTP Status:", response.status_code)
            print("Search URL:", target_url)
            print("Response:", response.text)
            print("==========================================\n")
            return []

        products = response.json()

        if not isinstance(products, list):
            print("[SHOPRITE] Unexpected Apify response format:")
            print(products)
            return []

        print(f"✅ Shoprite returned {len(products)} products.")
        return products[: max(1, int(max_products))]

    except requests.RequestException as exc:
        print(f"[SHOPRITE] Request failed: {type(exc).__name__}: {exc}")
        return []
    except ValueError as exc:
        print(f"[SHOPRITE] Invalid JSON response: {exc}")
        return []


def fetch_shoprite_product_detail(item: dict[str, Any]) -> dict[str, Any]:
    """Retrieve Shoprite product details and images using Anakin."""
    api_key = _get_anakin_api_key()
    if not api_key:
        return {}

    url = (item.get("url") or "").strip()
    article_number = item.get("articleNumber")
    unit = item.get("unitOfMeasure") or "EA"

    if not url or not article_number:
        return {}

    product_slug = f"{article_number}{unit}"
    path = urlparse(url).path.rstrip("/")
    slug_name = path.split("/")[-1]
    suffix = f"-{product_slug}"

    if not slug_name.endswith(suffix):
        print(f"[ANAKIN] Could not extract product slug: {url}")
        return {}

    slug_name = slug_name[: -len(suffix)]

    headers = {
        "X-API-Key": api_key,
        "Content-Type": "application/json",
    }

    payload = {
        "action_id": ANAKIN_ACTION_ID,
        "params": {
            "product_slug_name": slug_name,
            "product_slug": product_slug,
        },
    }

    try:
        print(f"[ANAKIN] Fetching {slug_name}...")
        response = requests.post(
            "https://anakin.io/v1/wire/task",
            headers=headers,
            json=payload,
            timeout=30,
        )
        response.raise_for_status()

        submission = response.json()
        job_id = submission.get("job_id")
        if not job_id:
            print(f"[ANAKIN] No job ID returned: {submission}")
            return {}

        job_url = f"https://anakin.io/v1/wire/jobs/{job_id}"

        for _ in range(30):
            time.sleep(3)
            job_response = requests.get(job_url, headers=headers, timeout=30)
            job_response.raise_for_status()
            job = job_response.json()

            if job.get("status") == "completed":
                result = job.get("data") or {}
                if result.get("status") != "ok":
                    print("[ANAKIN] Product detail request unsuccessful.")
                    return {}

                detail = result.get("data") or {}
                print(
                    f"[ANAKIN] Retrieved "
                    f"{detail.get('product_name', slug_name)}"
                )
                return detail

            if job.get("status") == "failed":
                print(f"[ANAKIN] Job failed: {job.get('error')}")
                return {}

        print("[ANAKIN] Product detail request timed out.")
        return {}

    except requests.RequestException as exc:
        print(f"[ANAKIN] Request failed: {exc}")
        return {}
    except ValueError as exc:
        print(f"[ANAKIN] Invalid response: {exc}")
        return {}


def save_shoprite_products(
    items: list[dict[str, Any]],
    enrich_images: bool = True,
    max_anakin_details: int = 1,
) -> int:
    """Upsert normalized Shoprite items into ProductListing and record price history."""
    if not items:
        return 0

    retailer = _get_or_create_shoprite_retailer()
    saved_count = 0
    detail_requests = 0
    model_fields = {f.name for f in ProductListing._meta.get_fields()}

    with transaction.atomic():
        for item in items:
            if not isinstance(item, dict):
                continue

            product_id = item.get("productId")
            article_number = item.get("articleNumber")
            unit = item.get("unitOfMeasure") or "EA"
            url = (item.get("url") or "").strip()

            sku = f"{article_number}{unit}" if article_number else product_id
            if not sku:
                continue

            current_price = _to_decimal(item.get("price"))
            if current_price is None:
                continue

            sku_str = str(sku).strip()
            existing_product = (
                ProductListing.objects.filter(
                    retailer=retailer,
                    retailer_product_id=sku_str,
                )
                .first()
            )

            detail: dict[str, Any] = {}
            if (
                enrich_images
                and detail_requests < max_anakin_details
                and (
                    existing_product is None
                    or not existing_product.image_url
                )
            ):
                detail = fetch_shoprite_product_detail(item)
                detail_requests += 1

            images = detail.get("images") or []
            image_url = (
                images[0]
                if images
                else (
                    existing_product.image_url
                    if existing_product
                    else (item.get("imageUrl") or item.get("image_url") or "")
                )
            )

            barcodes = item.get("barcodes") or []
            barcode = (
                barcodes[0]
                if isinstance(barcodes, list) and barcodes
                else ""
            )
            barcode = str(detail.get("gtin") or barcode or "").strip()

            promotions = item.get("promotions") or []
            attributes = item.get("attributes") or {}
            stock_status = _resolve_stock_status(item)

            price_changed = (
                existing_product is not None
                and existing_product.current_price != current_price
            )

            regular_price = _to_decimal(
                item.get("regularPrice") or item.get("listPrice")
            )
            if (
                regular_price is not None
                and regular_price > current_price
            ):
                previous_price = regular_price
            elif price_changed and existing_product is not None:
                previous_price = existing_product.current_price
            elif existing_product is not None:
                previous_price = existing_product.previous_price
            else:
                previous_price = None

            is_on_special = bool(
                item.get("isOnPromotion")
                or bool(promotions)
                or (
                    previous_price is not None
                    and previous_price > current_price
                )
            )

            specifications: dict[str, Any] = {
                "product_id": product_id,
                "article_number": article_number,
                "unit_of_measure": unit,
                "price_unit": item.get("priceUnit"),
                "weight_range": item.get("weightRange"),
                "promotions": promotions,
                "promotion_count": item.get("promotionCount", 0),
                "store_id": item.get("storeId"),
                "barcodes": barcodes,
                "attributes": attributes,
                "box_content": item.get("boxContent"),
            }

            if detail:
                specifications["anakin_detail"] = {
                    "category_tree": detail.get("category_tree"),
                    "sub_category": detail.get("sub_category"),
                    "pack_size": detail.get("pack_size"),
                    "max_qty_allowed": detail.get("max_qty_allowed"),
                    "seller_name": detail.get("seller_name"),
                    "gtin": detail.get("gtin"),
                }

            display_name = (
                detail.get("product_name")
                or item.get("displayName")
                or item.get("name")
                or "Unknown Product"
            ).strip()[:255]

            defaults: dict[str, Any] = {
                "name": display_name,
                "brand": (
                    detail.get("brand") or item.get("brand") or ""
                ).strip()[:150],
                "current_price": current_price,
                "previous_price": previous_price,
                "is_on_special": is_on_special,
                "product_url": url[:1000],
                "image_url": str(image_url)[:1000],
                "stock_status": stock_status,
                "last_verified": timezone.now(),
            }

            if "description" in model_fields:
                defaults["description"] = (
                    detail.get("description") or item.get("description") or ""
                )
            if "barcode" in model_fields and barcode:
                defaults["barcode"] = barcode[:100]
            if "currency" in model_fields:
                defaults["currency"] = (item.get("currency") or "ZAR").strip()
            if "specifications" in model_fields:
                defaults["specifications"] = specifications
            if "promotions" in model_fields:
                defaults["promotions"] = promotions
            if "promo_label" in model_fields and promotions:
                promo_labels = [
                    p.get("text") or p.get("description") or str(p)
                    if isinstance(p, dict)
                    else str(p)
                    for p in promotions
                ]
                defaults["promo_label"] = ", ".join(
                    lbl.strip() for lbl in promo_labels if str(lbl).strip()
                )[:255]
            if "discount_percentage" in model_fields:
                if (
                    previous_price is not None
                    and previous_price > current_price
                    and previous_price > Decimal("0.00")
                ):
                    pct = (
                        (previous_price - current_price) / previous_price
                    ) * Decimal("100")
                    defaults["discount_percentage"] = pct.quantize(Decimal("0.1"))
                else:
                    defaults["discount_percentage"] = Decimal("0.0")

            product, _ = ProductListing.objects.update_or_create(
                retailer=retailer,
                retailer_product_id=sku_str,
                defaults=defaults,
            )

            if existing_product is None or price_changed:
                ProductPriceHistory.objects.create(
                    product=product,
                    price=current_price,
                    source=retailer.name,
                )

            saved_count += 1
            print(
                f"[SAVED] {sku_str} | "
                f"Image: {'Yes' if image_url else 'No'}"
            )

    print(f"\nSaved {saved_count} Shoprite products.")
    print(f"Anakin detail requests: {detail_requests}")
    return saved_count