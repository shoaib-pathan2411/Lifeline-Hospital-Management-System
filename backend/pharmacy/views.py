from django.db.models import F, ProtectedError
from django.shortcuts import render
from rest_framework import generics, status
from .models import Medicine, Prescription
from .serializers import MedicineSerializer, PrescriptionSerializer
from rest_framework.response import Response

# Create your views here.

class MedicineListCreateAPIView(generics.ListCreateAPIView):
    queryset = Medicine.objects.all()
    serializer_class = MedicineSerializer
    filterset_fields = ["category", "is_active"]
    search_fields = ["name", "genric_name"]
    ordering_fields = ["name", "unit_price", "stock_quantity", "expiry_date"]
    
class MedicineDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Medicine.objects.all()
    serializer_class = MedicineSerializer
    
    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete this medicine because it is referenced in prescriptions."},
                status=status.HTTP_400_BAD_REQUEST,
            )
            
class LowStockMedicineListAPIView(generics.ListAPIView):
    serializer_class = MedicineSerializer
    
    def get_queryset(self):
        return Medicine.objects.filter(
            is_active=True,
            stock_quantity__lte=F("recorder_level"),
        ).order_by("stock_quantity", "name")
        
class PrescriptionListCreateAPIView(generics.ListCreateAPIView):
    queryset = (
        Prescription.objects.select_related(
            "appointment", "appointment__patient", "appointment__doctor"
        ).prefetch_related("items__medicine").all()
    )
    serializer_class = PrescriptionSerializer
    filterset_fields = ["appointment", "appointment__patient", "appointment__doctor"]
    search_fields = [
        "diagnosis",
        "appointment__patient__first_name",
        "appointment__patient__last_name",
        "appointment__doctor__first_name",
        "appointment__doctor__last_name",
    ]
    ordering_fields = ["created_at", "follow_up_date"]
    
class PrescriptionDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = (
        Prescription.objects.select_related(
            "appointment", "appointment__patient", "appointment__doctor"
        )
        .prefetch_related("items__medicine")
        .all()
    )
    serializer_class = PrescriptionSerializer

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        with transaction.atomic():
            old_items = list(instance.items.all())
            med_ids = sorted({item.medicine_id for item in old_items})
            locked_medicines = {
                med.id: med
                for med in Medicine.objects.select_for_update().filter(id__in=med_ids)
            }
            for item in old_items:
                med = locked_medicines[item.medicine_id]
                med.stock_quantity += item.quantity
                med.save(update_fields=["stock_quantity", "updated_at"])
            instance.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)