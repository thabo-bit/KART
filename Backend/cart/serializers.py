from rest_framework import serializers
from .models import CartItem
from products.serializers import ProductListingSerializer

class CartItemSerializer(serializers.ModelSerializer):
    product_details = ProductListingSerializer(source="product", read_only=True)

    class Meta:
        model = CartItem
        fields = ['id', 'product', 'product_details', 'quantity']