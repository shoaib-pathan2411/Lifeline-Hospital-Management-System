from django.utils import timezone
from rest_framework import serializers
from .models import Department, Doctor, Patient

class DepartmentSerializer(serializers.ModelSerializer):
    doctors_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Department
        fields = '__all__'

    def get_doctors_count(self, obj):
        return getattr(obj, 'doctors_count', obj.doctors.count())
    
    
class DoctorSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    department_name = serializers.CharField(source='department.name', read_only=True)
    
    class Meta:
        model = Doctor
        fields = '__all__'
        
    def validate_consultation_fee(self, value):
        if value < 0:
            raise serializers.ValidationError("Consultation fee must be a positive value.")
        return value
    
    def validae_department(self, value):
        if not value.is_active:
            raise serializers.ValidationError("Cannot assign a doctor to an inactive department.")
        
        return value
    
class PatientSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    age = serializers.ReadOnlyField()
    
    class Meta:
        model = Patient
        fields = '__all__'
        
    def validate_date_of_birth(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Date of birth cannot be in the future.")
        return value
    
    def validate_phone(self, value):
        cleaned = value.strip()
        if not cleaned.isdigit() or len(cleaned) != 10:
            raise serializers.ValidationError("Phone number must be a valid 10-digit number.")
        return cleaned