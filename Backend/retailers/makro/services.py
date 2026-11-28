from decimal import Decimal, InvalidOperation
import os
import random
import time
from typing import Any
import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from products.models import ProductListing, ProductPriceHistory
from retailers.models import Retailer

from .importer import import_feed
from .normalizer import normalize_product
from .website import discover_product_urls, fetch_makro_product


DEFAULT_MAKRO_ACTOR_ID = "zaiq~makro-sa-scraper"


def _get_apify_token() -> str:
    token = (
        getattr(settings, "APIFY_TOKEN", None)
        or getattr(settings, "APIFY_API_TOKEN", None)
        or os.getenv("APIFY_TOKEN")
        or os.getenv("APIFY_API_TOKEN")
        or ""
    )
    return token.strip()


def _get_makro_actor_id() -> str:
    actor_id = (
        getattr(settings, "MAKRO_APIFY_ACTOR_ID", None)
        or os.getenv("MAKRO_APIFY_ACTOR_ID")
        or DEFAULT_MAKRO_ACTOR_ID
    )
    return str(actor_id).strip()


def _to_decimal(value: Any, default: Decimal | None = None) -> Decimal | None:
    if value is None or value == "":
        return default
    if isinstance(value, Decimal):
        return value
    if isinstance(value, (int, float)):
        return Decimal(str(value))
    cleaned = str(value).replace("R", "").replace(",", "").strip()
    if not cleaned:
        return default
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return default


def _get_or_create_makro_retailer() -> Retailer:
    retailer, _ = Retailer.objects.get_or_create(
        code="MAKRO",
        defaults={
            "name": "Makro",
            "website": "https://www.makro.co.za",
        },
    )
    if not retailer.name:
        retailer.name = "Makro"
        retailer.save(update_fields=["name"])
    return retailer


def find_existing_product(retailer: Retailer, item: dict[str, Any]):
    product = None
    if item.get("retailer_product_id"):
        matches = ProductListing.objects.filter(
            retailer=retailer,
            retailer_product_id=item["retailer_product_id"],
        )
        if matches.count() > 1:
            raise ValueError("Duplicate retailer product IDs found.")
        product = matches.first()

    if product is None and item.get("sku"):
        matches = ProductListing.objects.filter(
            retailer=retailer,
            sku=item["sku"],
        )
        if matches.count() > 1:
            raise ValueError("Duplicate SKUs found.")
        product = matches.first()

    return product


def import_makro_products(file_path: str) -> dict[str, Any]:
    retailer = _get_or_create_makro_retailer()
    result = import_feed(file_path)
    saved = 0
    errors = list(result["errors"])

    for index, item in enumerate(result["products"], start=1):
        try:
            product = find_existing_product(retailer, item)
            new_price = _to_decimal(item.get("current_price"))
            if product:
                price_changed = (
                    new_price is not None
                    and product.current_price != new_price
                )
                for field, value in item.items():
                    setattr(product, field, value)
                product.last_verified = timezone.now()
                product.save()
                if price_changed:
                    ProductPriceHistory.objects.create(
                        product=product,
                        price=product.current_price,
                        source=retailer.name,
                    )
            else:
                product = ProductListing.objects.create(
                    retailer=retailer,
                    **item,
                    last_verified=timezone.now(),
                )
                ProductPriceHistory.objects.create(
                    product=product,
                    price=product.current_price,
                    source=retailer.name,
                )
            saved += 1
        except Exception as error:
            errors.append({"row": index, "error": str(error)})

    return {
        "total": result["total_rows"],
        "saved": saved,
        "failed": len(errors),
        "errors": errors,
    }


@transaction.atomic
def sync_makro_product(url: str) -> dict[str, Any]:
    retailer = _get_or_create_makro_retailer()
    raw_product = fetch_makro_product(url)
    item = normalize_product(raw_product)
    product = find_existing_product(retailer, item)
    created = product is None
    price_changed = False

    if created:
        product = ProductListing.objects.create(
            retailer=retailer,
            **item,
            last_verified=timezone.now(),
        )
        price_changed = True
    else:
        old_price = product.current_price
        price_changed = old_price != item["current_price"]
        for field, value in item.items():
            if field == "previous_price" and value is None:
                continue
            setattr(product, field, value)
        product.last_verified = timezone.now()
        product.save()

    if price_changed:
        ProductPriceHistory.objects.create(
            product=product,
            price=product.current_price,
            source=retailer.name,
        )

    return {
        "product": product,
        "created": created,
        "price_changed": price_changed,
        "current_price": product.current_price,
        "last_verified": product.last_verified,
    }


def sync_makro_listing(
    listing_url: str,
    max_products: int = 60,
    min_delay: int = 5,
    max_delay: int = 10,
) -> dict[str, Any]:
    urls = discover_product_urls(listing_url, max_links=max_products)
    saved = 0
    failed = []
    results = []

    for index, url in enumerate(urls, start=1):
        for attempt in range(3):
            try:
                result = sync_makro_product(url)
                saved += 1
                results.append(
                    {
                        "url": url,
                        "name": result["product"].name,
                        "price": str(result["current_price"]),
                    }
                )
                print(
                    f"[{index}/{len(urls)}] OK  "
                    f"{result['product'].name} ({result['current_price']})"
                )
                break
            except Exception as error:
                if attempt == 2:
                    failed.append({"url": url, "error": str(error)})
                    print(f"[{index}/{len(urls)}] FAIL {url} -> {error}")
                else:
                    time.sleep(random.uniform(1, 3))
        time.sleep(random.uniform(min_delay, max_delay))

    return {
        "listing_url": listing_url,
        "discovered": len(urls),
        "saved": saved,
        "failed": len(failed),
        "results": results,
        "errors": failed,
    }


def fetch_makro_data(query: str, max_products: int = 5) -> list[dict[str, Any]]:
    print(f"\n🔎 Searching Apify for Makro: '{query}'...")

    apify_token = _get_apify_token()
    if not apify_token:
        print(
            "[WARN] Neither APIFY_TOKEN nor APIFY_API_TOKEN is set; skipping Makro scrape."
        )
        return []

    actor_id = _get_makro_actor_id()
    api_url = (
        f"https://api.apify.com/v2/acts/{actor_id}/"
        "run-sync-get-dataset-items"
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
            timeout=60,
        )

        if response.status_code not in (200, 201):
            print(
                f"❌ Apify HTTP Error {response.status_code}: {response.text}"
            )
            return []

        data = response.json()

        if isinstance(data, dict) and "error" in data:
            print(f"❌ Apify returned an error: {data['error']}")
            return []

        if not isinstance(data, list):
            print(f"❌ Unexpected Apify response format: {type(data)}")
            return []

        items = [entry for entry in data if isinstance(entry, dict)]
        print(f"✅ Makro returned {len(items)} products.")
        return items

    except requests.Timeout:
        print("❌ Makro search failed: Apify took too long to respond (Timeout).")
        return []
    except Exception as e:
        print(f"❌ Makro search failed: {e}")
        return []