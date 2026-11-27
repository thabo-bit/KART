from decimal import Decimal, InvalidOperation
import os
import re
from typing import Any
import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from products.models import ProductListing, ProductPriceHistory
from retailers.models import Retailer


APIFY_ACTOR_ID = "shahidirfan~takealot-products-scraper"
APIFY_SYNC_ENDPOINT = (
    f"https://api.apify.com/v2/acts/{APIFY_ACTOR_ID}/run-sync-get-dataset-items"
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


def _to_decimal(value: Any) -> Decimal | None:
    if value is None or value == "":
        return None
    if isinstance(value, Decimal):
        return value
    if isinstance(value, (int, float)):
        return Decimal(str(value))
    cleaned = re.sub(r"[^\d.]", "", str(value))
    if not cleaned:
        return None
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return None


def _get_or_create_takealot_retailer() -> Retailer:
    retailer, _ = Retailer.objects.get_or_create(
        code="TAKEALOT",
        defaults={
            "name": "Takealot",
            "website": "https://www.takealot.com",
        },
    )
    if not retailer.name:
        retailer.name = "Takealot"
        retailer.save(update_fields=["name"])
    return retailer


def _extract_promotions(entry: dict[str, Any], saving_text: str) -> list[str]:
    promos: list[str] = []
    if saving_text:
        promos.append(saving_text)

    badges = entry.get("badges")
    if isinstance(badges, list):
        for badge in badges:
            if not badge:
                continue
            if isinstance(badge, dict):
                raw_label = (
                    badge.get("text")
                    or badge.get("label")
                    or badge.get("title")
                    or ""
                )
            else:
                raw_label = str(badge)
            label = str(raw_label).strip()
            if label and label not in promos:
                promos.append(label)
    elif isinstance(badges, str) and badges.strip():
        label = badges.strip()
        if label not in promos:
            promos.append(label)

    return promos


def fetch_takealot_data(
    query: str,
    max_products: int = 15,
    max_pages: int = 2,
    url: str | None = None,
    timeout: int = 180,
) -> list[dict[str, Any]]:
    """Run shahidirfan/takealot-products-scraper on Apify and return normalized items."""
    token = _get_apify_token()
    if not token:
        print(
            "[WARN] Neither APIFY_TOKEN nor APIFY_API_TOKEN is set; skipping Takealot scrape."
        )
        return []

    actor_input: dict[str, Any] = {
        "results_wanted": max(1, int(max_products)),
        "max_pages": max(1, int(max_pages)),
    }
    if url and url.strip():
        actor_input["url"] = url.strip()
        if query and query.strip():
            actor_input["keyword"] = query.strip()
    else:
        actor_input["keyword"] = (query or "").strip()

    try:
        response = requests.post(
            APIFY_SYNC_ENDPOINT,
            params={"token": token},
            json=actor_input,
            timeout=timeout,
        )
        response.raise_for_status()
        raw_items = response.json()
    except requests.RequestException as exc:
        print(f"[FAIL] Takealot Apify request error: {exc}")
        return []
    except ValueError as exc:
        print(f"[FAIL] Takealot Apify JSON decode error: {exc}")
        return []

    if not isinstance(raw_items, list):
        return []

    normalized: list[dict[str, Any]] = []
    for entry in raw_items:
        if not isinstance(entry, dict):
            continue

        title = (entry.get("title") or "").strip()
        if not title:
            continue

        current_price = _to_decimal(entry.get("current_price"))
        if current_price is None:
            prices = entry.get("prices")
            if isinstance(prices, list) and prices:
                current_price = _to_decimal(prices[0])
        if current_price is None:
            continue

        list_price = _to_decimal(entry.get("list_price"))
        previous_price = (
            list_price
            if list_price is not None and list_price > current_price
            else None
        )

        saving_text = (entry.get("saving") or "").strip()
        promotions = _extract_promotions(entry, saving_text)
        is_on_special = bool(previous_price is not None or promotions)

        product_id = entry.get("product_id") or entry.get("tsin") or entry.get("slug")
        retailer_product_id = str(product_id).strip() if product_id else title[:120]

        category = (
            entry.get("category_slug")
            or entry.get("department_slug")
            or "General"
        )
        category_str = str(category).replace("-", " ").title()

        in_stock = bool(
            entry.get("is_in_stock")
            if entry.get("is_in_stock") is not None
            else entry.get("add_to_cart_available", True)
        )
        availability_status = (entry.get("availability_status") or "").strip().lower()
        if not in_stock:
            stock_status = "out_of_stock"
        elif "limited" in availability_status or "low" in availability_status:
            stock_status = "limited"
        else:
            stock_status = "in_stock"

        normalized.append(
            {
                "retailer_product_id": retailer_product_id,
                "name": title[:255],
                "brand": (entry.get("brand") or "Takealot").strip()[:150],
                "category": category_str[:150],
                "current_price": current_price,
                "previous_price": previous_price,
                "is_on_special": is_on_special,
                "promotions": promotions,
                "currency": (entry.get("currency") or "ZAR").strip(),
                "product_url": (entry.get("product_url") or "").strip()[:1000],
                "image_url": (entry.get("image_url") or "").strip()[:1000],
                "in_stock": in_stock,
                "stock_status": stock_status,
                "availability_status": (entry.get("availability_status") or "").strip(),
            }
        )

    return normalized[: max(1, int(max_products))]


def save_takealot_products(items: list[dict[str, Any]]) -> int:
    """Upsert normalized Takealot items into ProductListing and record price history."""
    if not items:
        return 0

    retailer = _get_or_create_takealot_retailer()
    saved_count = 0
    model_fields = {f.name for f in ProductListing._meta.get_fields()}

    with transaction.atomic():
        for item in items:
            retailer_product_id = item["retailer_product_id"]
            current_price = item["current_price"]
            promotions = item.get("promotions") or []

            existing = (
                ProductListing.objects.filter(
                    retailer=retailer,
                    retailer_product_id=retailer_product_id,
                )
                .first()
            )
            price_changed = (
                existing is not None and existing.current_price != current_price
            )

            previous_price = item.get("previous_price")
            if previous_price is None and price_changed:
                previous_price = existing.current_price
            elif previous_price is None and existing is not None:
                previous_price = existing.previous_price

            is_on_special = bool(
                item.get("is_on_special")
                or bool(promotions)
                or (
                    previous_price is not None
                    and previous_price > current_price
                )
            )

            defaults: dict[str, Any] = {
                "name": item["name"],
                "brand": item.get("brand") or "Takealot",
                "current_price": current_price,
                "previous_price": previous_price,
                "is_on_special": is_on_special,
                "product_url": item.get("product_url") or "",
                "image_url": item.get("image_url") or "",
                "stock_status": item.get("stock_status") or "in_stock",
                "last_verified": timezone.now(),
            }

            if "category" in model_fields:
                defaults["category"] = item.get("category") or "General"
            if "currency" in model_fields:
                defaults["currency"] = item.get("currency") or "ZAR"
            if "in_stock" in model_fields:
                defaults["in_stock"] = item.get("in_stock", True)
            if "availability_status" in model_fields:
                defaults["availability_status"] = item.get("availability_status") or ""
            if "promotions" in model_fields:
                defaults["promotions"] = promotions
            if "promo_label" in model_fields:
                defaults["promo_label"] = ", ".join(promotions)[:255]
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
                retailer_product_id=retailer_product_id,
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
                    f"   [DEAL] {item['name']} — {', '.join(promotions)} "
                    f"(R{current_price})"
                )

            saved_count += 1

    return saved_count