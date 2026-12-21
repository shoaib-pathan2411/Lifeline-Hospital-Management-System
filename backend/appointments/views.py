from django.shortcuts import render
from rest_framework import generics
from .models import Appointment
from .serializers import AppointmentSerializer, AppointmentStatusUpdateSerializer
from django.utils import timezone
# Create your views here.

class AppointmentListCreateAPIView(generics.ListCreateAPIView):
    queryset = Appointment.objects.all()
    serializer_class = AppointmentSerializer
    filterset_fields = ['doctor', 'patient', 'status', 'appointment_date']
    search_fields = ['patient__first_name', 'patient__last_name',
                     'doctor__first_name', 'doctor__last_name',
                     'reason']
    ordering_fields = ['appointment_date', 'appointment_time', 'created_at']
    
    
class AppointmentDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Appointment.objects.all()
    serializer_class = AppointmentSerializer
    
class AppointmentStatusUpdateAPIView(generics.UpdateAPIView):
    queryset = Appointment.objects.all()
    serializer_class = AppointmentStatusUpdateSerializer
    http_method_names = ['patch']
    
class TodayAppointmentsListAPIView(generics.ListAPIView):
    serializer_class = AppointmentSerializer
    
    def get_queryset(self):
        return(
            Appointment.objects.select_related('patient', 'doctor', 'doctor__department')
            .filter(appointment_date=timezone.localdate())
            .order_by('appointment_time')
        )