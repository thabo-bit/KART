import csv
import json
from pathlib import Path

from .normalizer import normalize_product


def load_feed(file_path):
    """Load a permitted Makro product feed from CSV or JSON."""
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(f"Feed file not found: {path}")

    if path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as file:
            rows = list(csv.DictReader(file))

    elif path.suffix.lower() == ".json":
        with path.open("r", encoding="utf-8") as file:
            data = json.load(file)

        rows = data.get("products", []) if isinstance(data, dict) else data

    else:
        raise ValueError("Only CSV and JSON feed files are supported.")

    if not isinstance(rows, list):
        raise ValueError("The feed must contain a list of products.")

    return rows


def import_feed(file_path):
    """Return normalised product records from an authorised feed."""
    rows = load_feed(file_path)
    products = []
    errors = []

    for index, row in enumerate(rows, start=1):
        try:
            products.append(normalize_product(row))
        except (ValueError, TypeError) as error:
            errors.append({
                "row": index,
                "error": str(error),
            })

    return {
        "total_rows": len(rows),
        "successful": len(products),
        "failed": len(errors),
        "products": products,
        "errors": errors,
    }
