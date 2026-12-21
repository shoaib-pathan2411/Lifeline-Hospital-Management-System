from django.urls import path
from .views import (AppointmentListCreateAPIView,
                   AppointmentDetailAPIView,
                   AppointmentStatusUpdateAPIView,
                   TodayAppointmentsListAPIView)

urlpatterns = [
    path('appointments/', AppointmentListCreateAPIView.as_view(), name='appointment-list-create'),
    path('appointments/today/', TodayAppointmentsListAPIView.as_view(), name='appointments-today'),
    path('appointments/<int:pk>/', AppointmentDetailAPIView.as_view(), name='appointment-detail'),
    path('appointments/<int:pk>/status/', AppointmentStatusUpdateAPIView.as_view(), name='appointment-status-update'),
]