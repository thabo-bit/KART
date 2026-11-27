
from django.db import models
from retailers.models import Retailer


class ProductListing(models.Model):

    STOCK_CHOICES = [
        ("in_stock", "In Stock"),
        ("out_of_stock", "Out of Stock"),
        ("limited", "Limited Stock"),
        ("unknown", "Unknown"),
    ]

    # Retailer information
    retailer = models.ForeignKey(
        Retailer,
        on_delete=models.CASCADE,
        related_name="listings"
    )

    # Product identity
    retailer_product_id = models.CharField(max_length=150, blank=True)
    sku = models.CharField(max_length=100, blank=True)
    barcode = models.CharField(max_length=50, blank=True)

    name = models.CharField(max_length=255)
    brand = models.CharField(max_length=150, blank=True)
    category = models.CharField(max_length=150, blank=True)
    description = models.TextField(blank=True)

    # Images and flexible specifications
    image_url = models.URLField(max_length=1000, blank=True)
    additional_images = models.JSONField(default=list, blank=True)
    specifications = models.JSONField(default=dict, blank=True)

    # Pricing
    current_price = models.DecimalField(max_digits=12, decimal_places=2)
    previous_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True
    )
    currency = models.CharField(max_length=3, default="ZAR")

    # Special offers
    is_on_special = models.BooleanField(default=False)
    special_start_date = models.DateTimeField(null=True, blank=True)
    special_end_date = models.DateTimeField(null=True, blank=True)

    # Stock
    stock_status = models.CharField(
        max_length=20,
        choices=STOCK_CHOICES,
        default="unknown"
    )
    stock_quantity = models.PositiveIntegerField(null=True, blank=True)

    # Ratings and seller
    average_rating = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        null=True,
        blank=True
    )
    review_count = models.PositiveIntegerField(default=0)
    seller_name = models.CharField(max_length=150, blank=True)

    # Original retailer listing
    product_url = models.URLField(max_length=1000, blank=True)

    # Tracking
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_verified = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.name} - {self.retailer.name}"

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["name"]),
            models.Index(fields=["barcode"]),
            models.Index(fields=["current_price"]),
            models.Index(fields=["is_on_special"]),
        ]


class ProductPriceHistory(models.Model):

    product = models.ForeignKey(
        ProductListing,
        on_delete=models.CASCADE,
        related_name="price_history"
    )

    price = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    source = models.CharField(
        max_length=100,
        default="Makro"
    )

    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        indexes = [
            models.Index(fields=["product", "recorded_at"])
        ]

    def __str__(self):
        return f"{self.product.name} - R{self.price}"
