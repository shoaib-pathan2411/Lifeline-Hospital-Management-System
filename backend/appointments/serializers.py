from django.utils import timezone
from rest_framework import serializers
from .models import Appointment


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.SerializerMethodField()
    doctor_name = serializers.SerializerMethodField()
    department_name = serializers.CharField(source='doctor.department.name', read_only=True)
    
    class Meta:
        model = Appointment
        fields = '__all__'
        
    def get_patient_name(self, obj):
        return f"{obj.patient.first_name} {obj.patient.last_name}"
    
    def get_doctor_name(self, obj):
        return f"Dr.{obj.doctor.first_name} {obj.doctor.last_name}"
    
    def validate_doctor(self, value):
        if not value.is_available:
            raise serializers.ValidationError("Selected doctor is currently unavailable.")
        return value
    
    def validate_patient(self, value):
        if not value.is_active:
            raise serializers.ValidationError("Selected patient record is currently inactive.")
        return value
    
    def validate_appointment_date(self, value):
        if value < timezone.localdate():
            raise serializers.ValidationError("Appointment date cannot be in the past.")
        return value
    
    def validate(self, attrs):
        if self.instance and self.instance.status in (
            Appointment.Status.CONFIRMED,
            Appointment.Status.COMPLETED,
        ):
            raise serializers.ValidationError(
                f"Cannot modify an appointment that is already {self.instance.status}."
        )
        
        doctor = attrs.get("doctor", getattr(self.instance, "doctor", None))
        patient = attrs.get("patient", getattr(self.instance, "patient", None))
        appointment_date = attrs.get(
            "appointment_date", getattr(self.instance, "appointment_date", None)
        )
        appointment_time = attrs.get(
            "appointment_time", getattr(self.instance, "appointment_time", None)
        )
        
        doctor_conflicts = Appointment.objects.filter(
            doctor=doctor,
            appointment_date=appointment_date,
            appointment_time=appointment_time,
        ).exclude(status=Appointment.Status.CANCELLED)

        patient_conflicts = Appointment.objects.filter(
            patient=patient,
            appointment_date=appointment_date,
            appointment_time=appointment_time,
        ).exclude(status=Appointment.Status.CANCELLED)
        
        if self.instance:
            doctor_conflicts = doctor_conflicts.exclude(pk=self.instance.pk)
            patient_conflicts = patient_conflicts.exclude(pk=self.instance.pk)
            
        if doctor_conflicts.exists():
            raise serializers.ValidationError(
               {"appointment_time": "This doctor already has an active appointment at this slot."}
            )
            
        if patient_conflicts.exists():
            raise serializers.ValidationError(
                {"appointment_time": "This patient already has an active appointment at this slot."}
            )
            
        return attrs

class AppointmentStatusUpdateSerializer(serializers.ModelSerializer):
    ALLOWED_TRANSITIONS = {
        Appointment.Status.PENDING: {Appointment.Status.CONFIRMED, Appointment.Status.CANCELLED},
        Appointment.Status.CONFIRMED: {Appointment.Status.COMPLETED, Appointment.Status.CANCELLED},
        Appointment.Status.CANCELLED: set(),
        Appointment.Status.COMPLETED: set(),
    }
    
    class Meta:
        model = Appointment
        fields = ['id', 'status', 'notes', 'updated_at']
        read_only_fields = ['id', 'updated_at']
        
    def validate_status(self, new_status):
        current_status = self.instance.status
        if new_status == current_status:
            return new_status
        
        allowed = self.ALLOWED_TRANSITIONS.get(current_status, set())
        if new_status not in allowed:
            raise serializers.ValidationError(
                f"cannot change status from '{current_status}' to '{new_status}'."
             )
        return new_status