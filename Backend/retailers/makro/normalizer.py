
import json
from decimal import Decimal, InvalidOperation
from django.utils.dateparse import parse_datetime


def parse_price(value):
    if value in (None, ""):
        return None

    try:
        price = Decimal(str(value).replace("R", "").replace(",", "").strip())
    except InvalidOperation:
        raise ValueError(f"Invalid price: {value}")

    if price < 0:
        raise ValueError("Price cannot be negative.")

    return price


def parse_json(value, default):
    if not value:
        return default

    if isinstance(value, (dict, list)):
        return value

    try:
        return json.loads(value)
    except (ValueError, TypeError):
        raise ValueError("Invalid JSON product information.")


def parse_date(value):
    if not value:
        return None

    result = parse_datetime(str(value))
    if result is None:
        raise ValueError(f"Invalid date: {value}")

    return result


def normalize_product(row):
    name = str(row.get("product_name") or row.get("name") or "").strip()

    if not name:
        raise ValueError("Product name is required.")

    price = parse_price(row.get("price") or row.get("current_price"))

    if price is None:
        raise ValueError(f"Price is required for {name}.")

    previous_price = parse_price(
        row.get("previous_price") or row.get("old_price")
    )

    is_special = str(row.get("is_on_special", "")).lower() in (
        "true", "1", "yes"
    )

    if row.get("is_on_special") in (None, ""):
        is_special = previous_price is not None and previous_price > price

    rating = row.get("average_rating") or None

    return {
        "retailer_product_id": row.get("retailer_product_id", ""),
        "sku": row.get("sku", ""),
        "barcode": row.get("barcode", ""),
        "name": name,
        "brand": row.get("brand", ""),
        "category": row.get("category", ""),
        "description": row.get("description", ""),
        "image_url": row.get("image_url", ""),
        "additional_images": parse_json(row.get("additional_images"), []),
        "specifications": parse_json(row.get("specifications"), {}),
        "current_price": price,
        "previous_price": previous_price,
        "currency": row.get("currency") or "ZAR",
        "is_on_special": is_special,
        "special_start_date": parse_date(row.get("special_start_date")),
        "special_end_date": parse_date(row.get("special_end_date")),
        "stock_status": row.get("stock_status") or "unknown",
        "stock_quantity": row.get("stock_quantity") or None,
        "average_rating": Decimal(str(rating)) if rating else None,
        "review_count": int(row.get("review_count") or 0),
        "seller_name": row.get("seller_name") or "Makro",
        "product_url": row.get("product_url") or row.get("url") or "",
    }
