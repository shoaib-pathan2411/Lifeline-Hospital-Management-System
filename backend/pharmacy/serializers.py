# from decimal import Decimal

# from django.db import transaction
# from django.utils import timezone
# from rest_framework import serializers

# from appointments.models import Appointment
# from .models import Medicine, Prescription, PrescriptionItem

# class MedicineSerializer(serializers.ModelSerializer):
#     is_low_stock = serializers.ReadOnlyField()
    
#     class Meta:
#         model = Medicine
#         fields = '__all__'
        
#     def validate_unit_price(self, value):
#         if value < 0:
#             raise serializers.ValidationError("Unit price cannot be negative.")
#         return value
    
# class PrescriptionItemSerializer(serializers.ModelSerializer):
#     medicine_name = serializers.CharField(source='medicine.name', read_only=True)
#     unit_price = serializers.DecimalField(source='medicine.unit_price', max_digits=10, decimal_places=2, read_only=True)
#     line_total = serializers.SerializerMethodField()
    
#     class Meta:
#         model = PrescriptionItem
#         fields = '__all__'
        
#     def get_line_total(self, obj):
#         return f"{obj.medicine.unit_price * obj.quantity:.2f}"
    
#     def validate_quantity(self, value):
#         if value < 1:
#             raise serializers.ValidationError("Quantity must be at least 1.")
#         return value
    
#     def validate_duration_days(self, value):
#         if value < 1:
#             raise serializers.ValidationError("Duration must be at least 1 day.")
#         return value
    
# class PrescriptionSerializer(serializers.ModelSerializer):
#     items = PrescriptionItemSerializer(many=True)
#     patient_name = serializers.SerializerMethodField()
#     doctor_name = serializers.SerializerMethodField()
#     appointment_date = serializers.DateField(source='appointment.appointment_date', read_only=True)
#     estimated_medicine_cost = serializers.SerializerMethodField()
    
#     class Meta:
#         model = Prescription
#         fields = '__all__'
        
#     def get_patient_name(self, obj):
#         patient = obj.appointment.patient
#         return f"{patient.first_name} {patient.last_name}"

#     def get_doctor_name(self, obj):
#         doctor = obj.appointment.doctor
#         return f"{doctor.first_name} {doctor.last_name}"

#     def get_estimated_medicine_cost(self, obj):
#         total = sum(
#             (item.medicine.unit_price * item.quantity for item in obj.items.all()),
#             Decimal("0.0"),
#         )
#         return f"{total:.2}"
    
#     def validate_appointment(self, value):
#         if value.status not in (
#             Appointment.Status.CONFIRMED,
#             Appointment.Status.COMPLETED,
#         ):
#             raise serializers.ValidationError(
#                 "Prescription can only be created for confirmed or completed appointments"
#         )
    
#         return value
    
#     def validate_follow_up_date(self, value):
#         if value and value < timezone.localdate():
#             raise serializers.ValidationError("Follow-up date cannot be in the past")
#         return value
    
#     def validate_items(self, value):
#         if not value:
#             raise serializers.ValidationError("at least one medicine item is required")
#         seen_medicine_ids = set()
#         for item in value:
#             med_id = item["medicine"].id
#             if med_id in seen_medicine_ids:
#                 raise serializers.ValidationError(
#                     "Duplicate medicine '{item['medicine].name}' in presription item."
#                 )
#             seen_medicine_ids.add(med_id)
#         return value
    
#     def _validate_and_deduct_stock(self, items_data, locked_medicine):
#         today = timezone.loacldate()
#         for item in items_data:
#             med = locked_medicine[item["medicine"].id]
#             if not med.is_active:
#                 raise serializers.ValidationError(
#                     {"items": f"Medicine '{med.name}' is currently inactive."}
#                 )
#             if med.expiry_date and med.expiry_date < today:
#                 raise serializers.ValidationError(
#                     {"items": f"Medicine '{med.name}' is expired (expired on {med.expiry_date})."}
#                 )
#             if med.stock_quantity < item["quantity"]:
#                 raise serializers.ValidationError(
#                     {
#                         "items": (
#                             f"Insufficient stock for '{med.name}'. "
#                             f"Available: {med.stock_quantity}, requested: {item['quantity']}."
#                         )
#                     }
#                 )
#             med.stock_quantity -= item["quantity"]
            
#     def create(self, validated_data):
#         items_data = validated_data.pop("items")
        
#         with transaction.atomic():
#             med_ids = sorted({item["medicine"].id for item in items_data})
#             locked_medicines = {
#                 med.id:med
#                 for med in Medicine.objects.select_for_update().filter(id__in=med_ids)
#             }
            
#             self._validate_and_deduct_stock(items_data, locked_medicines)
#             prescription = Prescription.objects.create(**validated_data)
#             for item_data in items_data:
#                 PrescriptionItem.objects.create(
#                     prescription=prescription,
#                     **item_data,
#                 )
            
#             for med in locked_medicines.values():
#                 med.save(update_fields=["stock_quantity", "updated_at"])
                
#         return prescription
    
#     def update(self, instance, validated_data):
#         items_data = validated_data.pop("items", None)
#         validated_data.pop("appointment", None)
        
#         with transaction.atomic():
#             for attr, value in validated_data.items():
#                 setattr(instance, attr, value)
#             instance.save()
            
#             if items_data is not None:
#                 old_items = list(instance.items.all())
#                 med_ids = sorted(
#                     {item.medicine_id for item in old_items} 
#                     | {item["medicine"].id for item in items_data}
#                 )
#                 locked_medicines = {
#                     med.id:med
                    
#                     for med in Medicine.objects.select_for_update().filter(id__in=med_ids)
#                 }
                
#                 for old_itme in old_items:
#                     locked_medicines[old_itme.medicine_id].stock_quantity += old_itme.quantity
#                 instance.items.all().delete()
                
#                 self._validate_and_deduct_stock(items_data, locked_medicines)
#                 for item in items_data:
#                     Prescription.objects.create(prscription=instance, **item)
#                 for med in locked_medicines.values():
#                     med.save(update_fields=["stock_quantity", "updated_at"])

#         return instance



from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from appointments.models import Appointment
from .models import Medicine, Prescription, PrescriptionItem


class MedicineSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.ReadOnlyField()

    class Meta:
        model = Medicine
        fields = [
            "id",
            "name",
            "generic_name",
            "category",
            "unit_price",
            "stock_quantity",
            "recorder_level",
            "is_low_stock",
            "expiry_date",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_unit_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Unit price cannot be negative.")
        return value


class PrescriptionItemSerializer(serializers.ModelSerializer):
    medicine_name = serializers.CharField(source="medicine.name", read_only=True)
    unit_price = serializers.DecimalField(
        source="medicine.unit_price",
        max_digits=10,
        decimal_places=2,
        read_only=True,
    )
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = PrescriptionItem
        fields = [
            "id",
            "medicine",
            "medicine_name",
            "unit_price",
            "dosage",
            "duration_days",
            "quantity",
            "line_total",
            "instructions",
        ]
        read_only_fields = ["id"]

    def get_line_total(self, obj):
        return f"{obj.medicine.unit_price * obj.quantity:.2f}"

    def validate_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError("Quantity must be at least 1.")
        return value

    def validate_duration_days(self, value):
        if value < 1:
            raise serializers.ValidationError("Duration must be at least 1 day.")
        return value


class PrescriptionSerializer(serializers.ModelSerializer):
    items = PrescriptionItemSerializer(many=True)
    patient_name = serializers.SerializerMethodField()
    doctor_name = serializers.SerializerMethodField()
    appointment_date = serializers.DateField(source="appointment.appointment_date", read_only=True)
    estimated_medicine_cost = serializers.SerializerMethodField()

    class Meta:
        model = Prescription
        fields = [
            "id",
            "appointment",
            "appointment_date",
            "patient_name",
            "doctor_name",
            "diagnosis",
            "advice",
            "follow_up_date",
            "items",
            "estimated_medicine_cost",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_patient_name(self, obj):
        patient = obj.appointment.patient
        return f"{patient.first_name} {patient.last_name}"

    def get_doctor_name(self, obj):
        doctor = obj.appointment.doctor
        return f"Dr. {doctor.first_name} {doctor.last_name}"

    def get_estimated_medicine_cost(self, obj):
        total = sum(
            (item.medicine.unit_price * item.quantity for item in obj.items.all()),
            Decimal("0.00"),
        )
        return f"{total:.2f}"

    def validate_appointment(self, value):
        if value.status not in (
            Appointment.Status.CONFIRMED,
            Appointment.Status.COMPLETED,
        ):
            raise serializers.ValidationError(
                "Prescription can only be created for confirmed or completed appointments."
            )
        return value

    def validate_follow_up_date(self, value):
        if value and value < timezone.localdate():
            raise serializers.ValidationError("Follow-up date cannot be in the past.")
        return value

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("At least one medicine item is required.")

        seen_medicine_ids = set()
        for item in value:
            med_id = item["medicine"].id
            if med_id in seen_medicine_ids:
                raise serializers.ValidationError(
                    f"Duplicate medicine '{item['medicine'].name}' in prescription items."
                )
            seen_medicine_ids.add(med_id)
        return value

    def _validate_and_deduct_stock(self, items_data, locked_medicines):
        today = timezone.localdate()
        for item in items_data:
            med = locked_medicines[item["medicine"].id]
            if not med.is_active:
                raise serializers.ValidationError(
                    {"items": f"Medicine '{med.name}' is currently inactive."}
                )
            if med.expiry_date and med.expiry_date < today:
                raise serializers.ValidationError(
                    {"items": f"Medicine '{med.name}' is expired (expired on {med.expiry_date})."}
                )
            if med.stock_quantity < item["quantity"]:
                raise serializers.ValidationError(
                    {
                        "items": (
                            f"Insufficient stock for '{med.name}'. "
                            f"Available: {med.stock_quantity}, requested: {item['quantity']}."
                        )
                    }
                )
            med.stock_quantity -= item["quantity"]

    def create(self, validated_data):
        items_data = validated_data.pop("items")

        with transaction.atomic():
            med_ids = sorted({item["medicine"].id for item in items_data})
            locked_medicines = {
                med.id: med
                for med in Medicine.objects.select_for_update().filter(id__in=med_ids)
            }

            self._validate_and_deduct_stock(items_data, locked_medicines)

            prescription = Prescription.objects.create(**validated_data)
            for item in items_data:
                PrescriptionItem.objects.create(prescription=prescription, **item)

            for med in locked_medicines.values():
                med.save(update_fields=["stock_quantity", "updated_at"])

        return prescription

    def update(self, instance, validated_data):
        items_data = validated_data.pop("items", None)
        validated_data.pop("appointment", None)

        with transaction.atomic():
            for attr, value in validated_data.items():
                setattr(instance, attr, value)
            instance.save()

            if items_data is not None:
                old_items = list(instance.items.all())
                med_ids = sorted(
                    {item.medicine_id for item in old_items}
                    | {item["medicine"].id for item in items_data}
                )
                locked_medicines = {
                    med.id: med
                    for med in Medicine.objects.select_for_update().filter(id__in=med_ids)
                }

                # Restore previous quantities first
                for old_item in old_items:
                    locked_medicines[old_item.medicine_id].stock_quantity += old_item.quantity
                instance.items.all().delete()

                # Validate and deduct new quantities
                self._validate_and_deduct_stock(items_data, locked_medicines)
                for item in items_data:
                    PrescriptionItem.objects.create(prescription=instance, **item)

                for med in locked_medicines.values():
                    med.save(update_fields=["stock_quantity", "updated_at"])

        return instance
                
                