from django.urls import path
from .views import DashboardSummaryAPIView, ReportsOverviewAPIView

urlpatterns = [
    path("dashboard/summary/", DashboardSummaryAPIView.as_view(), name="dashboard-summary"),
    path("reports/overview/", ReportsOverviewAPIView.as_view(), name="reports-overview"),
]