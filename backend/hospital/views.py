from django.shortcuts import render
from rest_framework import generics, status
from .models import Department, Doctor, Patient
from .serializers import DepartmentSerializer, DoctorSerializer, PatientSerializer
from django.db.models import ProtectedError, Count
from rest_framework.response import Response


# Create your views here.

class DepartmentListCreateAPIView(generics.ListCreateAPIView):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    filterset_fields = ['is_active']
    search_fields = ['name']
    ordering_fields = ['name', 'created_at']
    
    
class DepartmentDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    
    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"error": "Cannot delete this department because doctors are still assignes to it."},
                            status=status.HTTP_400_BAD_REQUEST,
                            )
            
            
class DoctorListCreateAPIView(generics.ListCreateAPIView):
    queryset = Doctor.objects.all()
    serializer_class = DoctorSerializer
    filterset_fields = ['department', 'is_available']
    search_fields = ['first_name', 'last_name', 'email', 'phone', 'specialization']
    ordering_fields = ['department', 'is_available', 'created_at']
    
class DoctorDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Doctor.objects.all()
    serializer_class = DoctorSerializer
    
    
class PatientListCreateAPIView(generics.ListCreateAPIView):
    queryset = Patient.objects.all()
    serializer_class = PatientSerializer
    filterset_fields = ['gender', 'blood_group','is_active']
    search_fields = ['first_name', 'last_name', 'email', 'disease']
    ordering_fields = ['date_of_birth', 'created_at', 'first_name']
    
class PatientDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Patient.objects.all()
    serializer_class = PatientSerializer
    
    