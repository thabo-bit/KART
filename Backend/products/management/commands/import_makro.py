import gzip
import time
import requests
import xml.etree.ElementTree as ET

from urllib.parse import urlparse, unquote

from django.core.management.base import BaseCommand
from retailers.models import Retailer
from products.models import ProductListing
from retailers.makro.services import sync_makro_product


SITEMAP_INDEX = "https://www.makro.co.za/sitemap_p_product_index_1.xml"

GROCERY_KEYWORDS = {
    "milk", "bread", "flour", "rice", "pasta", "noodles", "cereal",
    "oats", "porridge", "coffee", "tea", "sugar", "salt", "spice",
    "seasoning", "sauce", "oil", "vinegar", "juice", "water",
    "beverage", "drink", "snack", "chips", "crisps", "biscuit",
    "cookie", "cracker", "chocolate", "sweets", "candy", "gum",
    "jam", "honey", "spread", "beans", "lentil", "soup", "tuna",
    "sardine", "fish", "chicken", "meat", "beef", "pork",
    "sausage", "boerewors", "frozen", "pizza", "vegetable",
    "fruit", "apple", "banana", "potato", "onion", "tomato",
    "cheese", "yoghurt", "yogurt", "butter", "cream", "egg",
    "mayonnaise", "ketchup", "mustard", "baby-food", "formula",
    "nappies", "diaper", "toilet-paper", "tissue", "detergent",
    "washing-powder", "fabric-softener", "dishwashing", "bleach",
    "disinfectant", "cleaner", "refuse-bag", "soap", "shampoo",
    "conditioner", "toothpaste", "toothbrush", "deodorant",
    "sanitary", "pet-food", "dog-food", "cat-food"
}

EXCLUDE_KEYWORDS = {
    "furniture", "chair", "table", "painting", "book", "drill",
    "generator", "phone", "mobile", "case", "bracelet", "jewellery",
    "jewelry", "motorcycle", "vehicle", "tool", "laptop", "television",
    "camera", "light", "speaker", "watch", "curtain", "duvet"
}

HEADERS = {"User-Agent": "Mozilla/5.0"}


def download_xml(url):
    response = requests.get(url, headers=HEADERS, timeout=45)
    response.raise_for_status()

    content = response.content

    if content[:2] == b"\x1f\x8b":
        content = gzip.decompress(content)

    return ET.fromstring(content)


def get_locations(root):
    return [
        element.text.strip()
        for element in root.iter()
        if element.tag.endswith("loc") and element.text
    ]


def is_grocery_url(url):
    path = unquote(urlparse(url).path).lower()
    slug = path.split("/p/")[0].rsplit("/", 1)[-1]

    if any(word in slug for word in EXCLUDE_KEYWORDS):
        return False

    return any(word in slug for word in GROCERY_KEYWORDS)


class Command(BaseCommand):
    help = "Import up to 500 Makro grocery listings from the product sitemap."

    def add_arguments(self, parser):
        parser.add_argument("--limit", type=int, default=500)
        parser.add_argument("--delay", type=float, default=1.2)

    def handle(self, *args, **options):
        limit = options["limit"]
        delay = options["delay"]

        retailer = Retailer.objects.get(code="MAKRO")
        current_count = ProductListing.objects.filter(
            retailer=retailer
        ).count()

        if current_count >= limit:
            self.stdout.write(
                self.style.SUCCESS(
                    f"Makro already has {current_count} listings."
                )
            )
            return

        self.stdout.write("Reading Makro sitemap index...")

        index_root = download_xml(SITEMAP_INDEX)
        sitemap_urls = get_locations(index_root)

        seen_urls = set()
        created = 0
        updated = 0
        failed = 0
        attempted = 0

        self.stdout.write(
            f"Found {len(sitemap_urls)} product sitemap files."
        )

        for sitemap_url in sitemap_urls:
            if current_count >= limit:
                break

            if not sitemap_url.endswith(".xml.gz"):
                continue

            self.stdout.write(f"Reading: {sitemap_url}")

            try:
                sitemap_root = download_xml(sitemap_url)
                product_urls = get_locations(sitemap_root)
            except Exception as error:
                failed += 1
                self.stderr.write(f"Sitemap error: {error}")
                continue

            for url in product_urls:
                if current_count >= limit:
                    break

                if url in seen_urls or not is_grocery_url(url):
                    continue

                seen_urls.add(url)
                attempted += 1

                try:
                    result = sync_makro_product(url)

                    if result["created"]:
                        created += 1
                        current_count += 1
                    else:
                        updated += 1

                    self.stdout.write(
                        f"[{current_count}/{limit}] "
                        f"{result['product'].name} - "
                        f"R{result['current_price']}"
                    )

                except Exception as error:
                    failed += 1
                    self.stderr.write(
                        f"Failed: {url} | {error}"
                    )

                time.sleep(delay)

        self.stdout.write("")
        self.stdout.write(self.style.SUCCESS("IMPORT FINISHED"))
        self.stdout.write(f"Total Makro listings: {current_count}")
        self.stdout.write(f"New products: {created}")
        self.stdout.write(f"Updated products: {updated}")
        self.stdout.write(f"Failed requests: {failed}")
        self.stdout.write(f"Product pages attempted: {attempted}")
