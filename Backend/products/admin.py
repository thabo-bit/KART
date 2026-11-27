from django.contrib import admin
from .models import ProductListing

@admin.register(ProductListing)
class ProductListingAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "brand",
        "retailer",
        "current_price",
        "is_on_special",
        "stock_status",
        "last_verified",
    )

    list_filter = (
        "retailer",
        "category",
        "is_on_special",
        "stock_status",
    )

    search_fields = (
        "name",
        "brand",
        "sku",
        "barcode",
    )