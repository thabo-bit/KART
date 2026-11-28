from concurrent.futures import ThreadPoolExecutor
import requests
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.db.models import Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie

from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ProductListing
from .serializers import ProductListingSerializer

from retailers.checkers.services import (
    fetch_checkers_data,
    save_checkers_products,
)
from retailers.makro.services import fetch_makro_data, sync_makro_product
from retailers.picknpay.services import fetch_picknpay_data, save_pnp_products
from retailers.shoprite.services import fetch_shoprite_data, save_shoprite_products
from retailers.takealot.services import (
    fetch_takealot_data,
    save_takealot_products,
)
from retailers.woolworths.services import (
    fetch_woolworths_data,
    save_woolworths_products,
)


def _safe_future_result(future, retailer_name: str) -> list[dict]:
    try:
        result = future.result(timeout=65)
        if not isinstance(result, list):
            return []
        return [item for item in result if isinstance(item, dict)]
    except Exception as e:
        print(f"[WARN] {retailer_name} fetch failed: {e}")
        return []


def _safe_save(save_fn, items: list[dict], retailer_name: str) -> int:
    try:
        return save_fn(items)
    except Exception as e:
        print(f"[FAIL] {retailer_name} save error: {e}")
        return 0


# ==========================================
# PUBLIC PRODUCT VIEWS
# ==========================================

class ProductListView(generics.ListAPIView):
    serializer_class = ProductListingSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = (
            ProductListing.objects.select_related("retailer")
            .all()
            .order_by("-id")
        )

        search = self.request.query_params.get("search")
        category = self.request.query_params.get("category")
        retailer = self.request.query_params.get("retailer")

        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) | Q(brand__icontains=search)
            )

        if category:
            queryset = queryset.filter(category__icontains=category)

        if retailer:
            queryset = queryset.filter(retailer__code__iexact=retailer)

        return queryset


class ProductDetailView(generics.RetrieveAPIView):
    queryset = ProductListing.objects.select_related("retailer").all()
    serializer_class = ProductListingSerializer
    permission_classes = [AllowAny]

    def retrieve(self, request, *args, **kwargs):
        product = self.get_object()

        if product.retailer.code == "MAKRO" and product.product_url:
            try:
                result = sync_makro_product(product.product_url)
                product = result["product"]
            except (requests.RequestException, ValueError):
                pass

        serializer = self.get_serializer(product)
        return Response(serializer.data)


class SearchSuggestView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        query = request.query_params.get("q", "").strip()

        if not query:
            return Response([])

        matches = ProductListing.objects.filter(
            Q(name__icontains=query) | Q(brand__icontains=query)
        )[:5]

        suggestions = [
            {
                "query": item.name,
                "label": item.name,
                "price_from": item.current_price,
            }
            for item in matches
        ]

        return Response(suggestions)


# ==========================================
# PRODUCT SCRAPING
# ==========================================

@api_view(["POST"])
@permission_classes([AllowAny])
@csrf_exempt
def trigger_makro_scrape(request):
    query = (request.data.get("q") or "").strip()
    location = str(request.data.get("location") or "8001").strip()
    deals_only = bool(request.data.get("deals_only", False))

    if not query:
        return Response(
            {"error": "No query provided"},
            status=400,
        )

    try:
        with ThreadPoolExecutor(max_workers=6) as executor:
            f_makro = executor.submit(fetch_makro_data, query, 10)
            f_woolworths = executor.submit(fetch_woolworths_data, query, 10)
            f_pnp = executor.submit(fetch_picknpay_data, query, 10)
            f_shoprite = executor.submit(
                fetch_shoprite_data,
                search_term=query,
                max_products=20,
            )
            f_checkers = executor.submit(
                fetch_checkers_data,
                query=query,
                max_products=20,
                location=location,
                deals_only=deals_only,
            )
            f_takealot = executor.submit(
                fetch_takealot_data,
                query=query,
                max_products=15,
                max_pages=2,
            )

            makro_dicts = _safe_future_result(f_makro, "Makro")
            woolworths_dicts = _safe_future_result(f_woolworths, "Woolworths")
            pnp_dicts = _safe_future_result(f_pnp, "Pick n Pay")
            shoprite_dicts = _safe_future_result(f_shoprite, "Shoprite")
            checkers_dicts = _safe_future_result(f_checkers, "Checkers")
            takealot_dicts = _safe_future_result(f_takealot, "Takealot")

        makro_saved = 0

        for item in makro_dicts:
            url = item.get("url")
            if url:
                try:
                    sync_makro_product(url)
                    makro_saved += 1
                except Exception as e:
                    print(f"[FAIL] Makro save error: {e}")

        ww_saved = _safe_save(save_woolworths_products, woolworths_dicts, "Woolworths")
        pnp_saved = _safe_save(save_pnp_products, pnp_dicts, "Pick n Pay")
        shoprite_saved = _safe_save(save_shoprite_products, shoprite_dicts, "Shoprite")
        checkers_saved = _safe_save(save_checkers_products, checkers_dicts, "Checkers")
        takealot_saved = _safe_save(save_takealot_products, takealot_dicts, "Takealot")

        return Response({
            "status": "success",
            "saved": {
                "makro": makro_saved,
                "woolworths": ww_saved,
                "picknpay": pnp_saved,
                "shoprite": shoprite_saved,
                "checkers": checkers_saved,
                "takealot": takealot_saved,
            },
        })

    except Exception as e:
        print(f"Scraping error: {e}")

        return Response(
            {"error": str(e)},
            status=500,
        )


# ==========================================
# CSRF TOKEN
# ==========================================

@ensure_csrf_cookie
def get_csrf_token(request):
    return JsonResponse({
        "csrfToken": get_token(request),
    })


# ==========================================
# USER REGISTRATION
# ==========================================

@api_view(["POST"])
@permission_classes([AllowAny])
def register_user(request):
    data = request.data

    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()

    if not email or not password or not full_name:
        return Response(
            {"error": "All fields are required."},
            status=400,
        )

    if User.objects.filter(email__iexact=email).exists():
        return Response(
            {"error": "Email is already registered."},
            status=400,
        )

    if len(password) < 8:
        return Response(
            {"error": "Password must contain at least 8 characters."},
            status=400,
        )

    name_parts = full_name.split(" ", 1)
    first_name = name_parts[0]
    last_name = name_parts[1] if len(name_parts) > 1 else ""

    try:
        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )

        login(request._request, user)

        return Response({
            "status": "success",
            "message": "Account created successfully.",
            "user": {
                "email": user.email,
                "name": user.get_full_name(),
            },
        })

    except Exception as e:
        print(f"Registration error: {e}")

        return Response(
            {"error": "Registration failed. Please try again."},
            status=500,
        )


# ==========================================
# USER LOGIN
# ==========================================

@api_view(["POST"])
@permission_classes([AllowAny])
def login_user(request):
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""

    if not email or not password:
        return Response(
            {"error": "Email and password are required."},
            status=400,
        )

    user = authenticate(
        username=email,
        password=password,
    )

    if user is not None:
        login(request._request, user)

        return Response({
            "status": "success",
            "message": "Logged in successfully.",
            "user": {
                "email": user.email,
                "name": user.get_full_name(),
            },
        })

    return Response(
        {"error": "Invalid email or password."},
        status=400,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
@csrf_exempt
def logout_user(request):
    logout(request._request)

    return Response({
        "status": "success",
        "message": "Logged out successfully.",
    })