from django.urls import path

from .views import (
    BillDetailAPIView,
    BillListCreateAPIView,
    PaymentDetailAPIView,
    PaymentListCreateAPIView,
)

urlpatterns = [
    path("bills/", BillListCreateAPIView.as_view(), name="bill-list-create"),
    path("bills/<int:pk>/", BillDetailAPIView.as_view(), name="bill-detail"),
    path("payments/", PaymentListCreateAPIView.as_view(), name="payment-list-create"),
    path("payments/<int:pk>/", PaymentDetailAPIView.as_view(), name="payment-detail"),
]