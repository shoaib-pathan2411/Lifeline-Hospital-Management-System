import uuid
from decimal import Decimal, ROUND_HALF_UP
from django.db import models
from django.utils import timezone

from appointments.models import Appointment
from hospital.models import Patient


def generate_bill_number():
    today_str = timezone.localdate().strftime("%Y%m%d")
    short_id = uuid.uuid4().hex[:6].upper()
    return f"INV-{today_str}-{short_id}"


class Bill(models.Model):
    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PARTIAL = "partial", "Partial"
        PAID = "paid", "Paid"
        CANCELLED = "cancelled", "Cancelled"

    bill_number = models.CharField(
        max_length=30,
        unique=True,
        default=generate_bill_number,
        editable=False,
    )
    appointment = models.OneToOneField(
        Appointment,
        on_delete=models.PROTECT,
        related_name="bill",
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.PROTECT,
        related_name="bills",
    )
    consultation_fee = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    medicine_charges = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    lab_charges = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    other_charges = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    discount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    tax_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0.00")
    )
    tax_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    total_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    paid_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("0.00")
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.UNPAID,
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["payment_status", "created_at"]),
            models.Index(fields=["patient", "payment_status"]),
        ]

    @property
    def balance_due(self):
        due = self.total_amount - self.paid_amount
        return due if due > Decimal("0.00") else Decimal("0.00")

    def calculate_totals(self):
        subtotal = (
            self.consultation_fee
            + self.medicine_charges
            + self.lab_charges
            + self.other_charges
        )
        taxable_amount = subtotal - self.discount
        self.tax_amount = (
            taxable_amount * self.tax_percent / Decimal("100")
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        self.total_amount = taxable_amount + self.tax_amount

        if self.payment_status != self.PaymentStatus.CANCELLED:
            if self.paid_amount >= self.total_amount:
                self.payment_status = self.PaymentStatus.PAID
            elif self.paid_amount > Decimal("0.00"):
                self.payment_status = self.PaymentStatus.PARTIAL
            else:
                self.payment_status = self.PaymentStatus.UNPAID

    def __str__(self):
        return f"{self.bill_number} - {self.patient} (₹{self.total_amount})"


class Payment(models.Model):
    class PaymentMethod(models.TextChoices):
        CASH = "cash", "Cash"
        UPI = "upi", "UPI"
        CARD = "card", "Card"
        NET_BANKING = "net_banking", "Net Banking"
        INSURANCE = "insurance", "Insurance"

    bill = models.ForeignKey(
        Bill,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CASH,
    )
    transaction_reference = models.CharField(max_length=100, blank=True)
    notes = models.CharField(max_length=255, blank=True)
    paid_at = models.DateTimeField(auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-paid_at"]
        indexes = [
            models.Index(fields=["payment_method", "paid_at"]),
        ]

    def __str__(self):
        return f"{self.bill.bill_number} - ₹{self.amount} ({self.payment_method})"

