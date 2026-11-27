from rest_framework import viewsets, permissions
from rest_framework.authentication import SessionAuthentication
from .models import CartItem
from .serializers import CartItemSerializer

class CartViewSet(viewsets.ModelViewSet):
    serializer_class = CartItemSerializer
    permission_classes = [permissions.IsAuthenticated]
    authentication_classes = [SessionAuthentication] # 👈 Ensure this is here

    def get_queryset(self):
        return CartItem.objects.filter(user=self.request.user).order_by('-added_at')

    def perform_create(self, serializer):
        product = serializer.validated_data['product']
        quantity = serializer.validated_data.get('quantity', 1)
        
        cart_item, created = CartItem.objects.get_or_create(
            user=self.request.user, 
            product=product,
            defaults={'quantity': quantity}
        )
        if not created:
            cart_item.quantity += quantity
            cart_item.save()