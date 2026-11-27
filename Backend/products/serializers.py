
from rest_framework import serializers
from .models import ProductListing


class ProductListingSerializer(serializers.ModelSerializer):
    retailer_name = serializers.CharField(
        source="retailer.name",
        read_only=True
    )

    class Meta:
        model = ProductListing
        fields = "__all__"
