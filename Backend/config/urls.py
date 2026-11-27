from django.contrib import admin
from django.urls import include, path

from products.views import (
    SearchSuggestView,
    get_csrf_token,
    login_user,
    logout_user,
    register_user,
    trigger_makro_scrape,
)

urlpatterns = [
    path("admin/", admin.site.urls),

    path("api/products/", include("products.urls")),
    path("api/search/suggest/", SearchSuggestView.as_view(), name="search-suggest"),
    path("api/search/scrape/", trigger_makro_scrape, name="search-scrape"),
    path("api/cart/", include("cart.urls")),

    path("api/register/", register_user, name="register"),
    path("api/csrf/", get_csrf_token, name="csrf"),
    path("api/login/", login_user, name="login"),
    path("api/logout/", logout_user, name="logout"),
]