from django.db.models import ProtectedError
from rest_framework import generics, status
from rest_framework.response import Response

from .models import Bill, Payment
from .serializers import BillSerializer, PaymentSerializer


class BillListCreateAPIView(generics.ListCreateAPIView):
    queryset = (
        Bill.objects.select_related("patient", "appointment", "appointment__doctor")
        .prefetch_related("payments")
        .all()
    )
    serializer_class = BillSerializer
    filterset_fields = ["patient", "appointment", "payment_status"]
    search_fields = [
        "bill_number",
        "patient__first_name",
        "patient__last_name",
        "patient__phone",
    ]
    ordering_fields = ["created_at", "total_amount", "paid_amount"]


class BillDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = (
        Bill.objects.select_related("patient", "appointment", "appointment__doctor")
        .prefetch_related("payments")
        .all()
    )
    serializer_class = BillSerializer

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete a bill that already has recorded payments."},
                status=status.HTTP_400_BAD_REQUEST,
            )


class PaymentListCreateAPIView(generics.ListCreateAPIView):
    queryset = Payment.objects.select_related("bill", "bill__patient").all()
    serializer_class = PaymentSerializer
    filterset_fields = ["bill", "payment_method"]
    search_fields = ["bill__bill_number", "transaction_reference"]
    ordering_fields = ["paid_at", "amount"]


class PaymentDetailAPIView(generics.RetrieveAPIView):
    queryset = Payment.objects.select_related("bill", "bill__patient").all()
    serializer_class = PaymentSerializer
