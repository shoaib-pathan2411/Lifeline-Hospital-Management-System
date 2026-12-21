from django.urls import path

from .views import (
    LowStockMedicineListAPIView,
    MedicineDetailAPIView,
    MedicineListCreateAPIView,
    PrescriptionDetailAPIView,
    PrescriptionListCreateAPIView,
)

urlpatterns = [
    path("medicines/", MedicineListCreateAPIView.as_view(), name="medicine-list-create"),
    path("medicines/low-stock/", LowStockMedicineListAPIView.as_view(), name="medicine-low-stock"),
    path("medicines/<int:pk>/", MedicineDetailAPIView.as_view(), name="medicine-detail"),
    path("prescriptions/", PrescriptionListCreateAPIView.as_view(), name="prescription-list-create"),
    path("prescriptions/<int:pk>/", PrescriptionDetailAPIView.as_view(), name="prescription-detail"),
]