from decimal import Decimal, ROUND_HALF_UP
from django.db import transaction
from rest_framework import serializers

from appointments.models import Appointment
from pharmacy.models import Prescription
from .models import Bill, Payment


class PaymentSerializer(serializers.ModelSerializer):
    bill_number = serializers.CharField(source="bill.bill_number", read_only=True)
    bill_payment_status = serializers.CharField(source="bill.payment_status", read_only=True)
    remaining_balance = serializers.DecimalField(
        source="bill.balance_due",
        max_digits=10,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = Payment
        fields = [
            "id",
            "bill",
            "bill_number",
            "amount",
            "payment_method",
            "transaction_reference",
            "notes",
            "bill_payment_status",
            "remaining_balance",
            "paid_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "paid_at", "created_at", "updated_at"]

    def validate_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Payment amount must be greater than zero.")
        return value

    def create(self, validated_data):
        bill_ref = validated_data["bill"]
        amount = validated_data["amount"]

        with transaction.atomic():
            bill = Bill.objects.select_for_update().get(pk=bill_ref.pk)

            if bill.payment_status == Bill.PaymentStatus.CANCELLED:
                raise serializers.ValidationError(
                    {"bill": "Cannot record payment for a cancelled bill."}
                )

            if bill.payment_status == Bill.PaymentStatus.PAID or bill.balance_due <= Decimal("0.00"):
                raise serializers.ValidationError(
                    {"bill": "This bill is already fully paid."}
                )

            if amount > bill.balance_due:
                raise serializers.ValidationError(
                    {
                        "amount": (
                            f"Payment exceeds remaining balance. "
                            f"Balance due is ₹{bill.balance_due:.2f}."
                        )
                    }
                )

            payment = Payment.objects.create(**validated_data)

            bill.paid_amount += amount
            if bill.paid_amount >= bill.total_amount:
                bill.payment_status = Bill.PaymentStatus.PAID
            else:
                bill.payment_status = Bill.PaymentStatus.PARTIAL
            bill.save(update_fields=["paid_amount", "payment_status", "updated_at"])

            payment.bill = bill
            return payment


class BillSerializer(serializers.ModelSerializer):
    patient_name = serializers.SerializerMethodField()
    doctor_name = serializers.SerializerMethodField()
    balance_due = serializers.DecimalField(
        max_digits=10, decimal_places=2, read_only=True
    )
    payments = PaymentSerializer(many=True, read_only=True)

    class Meta:
        model = Bill
        fields = [
            "id",
            "bill_number",
            "appointment",
            "patient",
            "patient_name",
            "doctor_name",
            "consultation_fee",
            "medicine_charges",
            "lab_charges",
            "other_charges",
            "discount",
            "tax_percent",
            "tax_amount",
            "total_amount",
            "paid_amount",
            "balance_due",
            "payment_status",
            "notes",
            "payments",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "bill_number",
            "patient",
            "consultation_fee",
            "medicine_charges",
            "tax_amount",
            "total_amount",
            "paid_amount",
            "payment_status",
            "created_at",
            "updated_at",
        ]

    def get_patient_name(self, obj):
        return f"{obj.patient.first_name} {obj.patient.last_name}"

    def get_doctor_name(self, obj):
        doctor = obj.appointment.doctor
        return f"Dr. {doctor.first_name} {doctor.last_name}"

    def validate_appointment(self, value):
        if value.status not in (
            Appointment.Status.CONFIRMED,
            Appointment.Status.COMPLETED,
        ):
            raise serializers.ValidationError(
                "Bill can only be generated for confirmed or completed appointments."
            )
        return value

    def validate_lab_charges(self, value):
        if value < Decimal("0.00"):
            raise serializers.ValidationError("Lab charges cannot be negative.")
        return value

    def validate_other_charges(self, value):
        if value < Decimal("0.00"):
            raise serializers.ValidationError("Other charges cannot be negative.")
        return value

    def validate_discount(self, value):
        if value < Decimal("0.00"):
            raise serializers.ValidationError("Discount cannot be negative.")
        return value

    def validate_tax_percent(self, value):
        if value < Decimal("0.00") or value > Decimal("100.00"):
            raise serializers.ValidationError("Tax percentage must be between 0 and 100.")
        return value

    def _get_medicine_charges(self, appointment):
        prescription = (
            Prescription.objects.filter(appointment=appointment)
            .prefetch_related("items__medicine")
            .first()
        )
        if not prescription:
            return Decimal("0.00")
        return sum(
            (item.medicine.unit_price * item.quantity for item in prescription.items.all()),
            Decimal("0.00"),
        )

    def validate(self, attrs):
        if self.instance:
            if self.instance.payment_status in (
                Bill.PaymentStatus.PAID,
                Bill.PaymentStatus.CANCELLED,
            ):
                raise serializers.ValidationError(
                    f"Cannot modify a bill that is already {self.instance.payment_status}."
                )
            consultation_fee = self.instance.consultation_fee
            medicine_charges = self.instance.medicine_charges
            paid_amount = self.instance.paid_amount
        else:
            appointment = attrs["appointment"]
            consultation_fee = appointment.doctor.consultation_fee
            medicine_charges = self._get_medicine_charges(appointment)
            paid_amount = Decimal("0.00")

        lab_charges = attrs.get(
            "lab_charges", getattr(self.instance, "lab_charges", Decimal("0.00"))
        )
        other_charges = attrs.get(
            "other_charges", getattr(self.instance, "other_charges", Decimal("0.00"))
        )
        discount = attrs.get(
            "discount", getattr(self.instance, "discount", Decimal("0.00"))
        )
        tax_percent = attrs.get(
            "tax_percent", getattr(self.instance, "tax_percent", Decimal("0.00"))
        )

        subtotal = consultation_fee + medicine_charges + lab_charges + other_charges
        if discount > subtotal:
            raise serializers.ValidationError(
                {"discount": f"Discount cannot exceed subtotal (₹{subtotal:.2f})."}
            )

        taxable_amount = subtotal - discount
        tax_amount = (taxable_amount * tax_percent / Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        new_total = taxable_amount + tax_amount

        if self.instance and new_total < paid_amount:
            raise serializers.ValidationError(
                f"Updated total (₹{new_total:.2f}) cannot be less than amount already paid (₹{paid_amount:.2f})."
            )

        attrs["_consultation_fee"] = consultation_fee
        attrs["_medicine_charges"] = medicine_charges
        return attrs

    def create(self, validated_data):
        consultation_fee = validated_data.pop("_consultation_fee")
        medicine_charges = validated_data.pop("_medicine_charges")
        appointment = validated_data["appointment"]

        bill = Bill(
            patient=appointment.patient,
            consultation_fee=consultation_fee,
            medicine_charges=medicine_charges,
            **validated_data,
        )
        bill.calculate_totals()
        bill.save()
        return bill

    def update(self, instance, validated_data):
        validated_data.pop("_consultation_fee", None)
        validated_data.pop("_medicine_charges", None)
        validated_data.pop("appointment", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.calculate_totals()
        instance.save()
        return instance