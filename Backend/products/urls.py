from django.urls import path

from .views import (
    ProductDetailView,
    ProductListView,
    SearchSuggestView,
    get_csrf_token,
    login_user,
    logout_user,
    register_user,
    trigger_makro_scrape,
)

urlpatterns = [
    # Products
    path("", ProductListView.as_view(), name="product-list"),
    path("<int:pk>/", ProductDetailView.as_view(), name="product-detail"),
    path("search/suggest/", SearchSuggestView.as_view(), name="search-suggest"),

    # Product scraping
    path("scrape/", trigger_makro_scrape, name="product-scrape"),

    # Authentication
    path("csrf/", get_csrf_token, name="csrf-token"),
    path("register/", register_user, name="register"),
    path("login/", login_user, name="login"),
    path("logout/", logout_user, name="logout"),
]