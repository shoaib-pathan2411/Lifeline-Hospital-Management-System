from collections import defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.models import Appointment
from billing.models import Bill, Payment
from hospital.models import Department, Doctor, Patient
from pharmacy.models import Medicine


ZERO = Value(Decimal("0.00"), output_field=DecimalField(max_digits=12, decimal_places=2))


class DashboardSummaryAPIView(APIView):
    """Powers the main LifeLine Hospital Dashboard (KPI cards, Today's Appointments, Recent Patients)."""

    def get(self, request):
        today = timezone.localdate()

        # 1. Core counts
        total_doctors = Doctor.objects.count()
        available_doctors = Doctor.objects.filter(is_available=True).count()
        total_patients = Patient.objects.filter(is_active=True).count()
        total_departments = Department.objects.filter(is_active=True).count()

        appointment_stats = Appointment.objects.aggregate(
            total=Count("id"),
            today_count=Count("id", filter=Q(appointment_date=today)),
            pending_count=Count("id", filter=Q(status=Appointment.Status.PENDING)),
        )

        # 2. Revenue & pending dues (in ₹)
        total_revenue = Payment.objects.aggregate(
            total=Coalesce(Sum("amount"), ZERO)
        )["total"]

        pending_dues = (
            Bill.objects.exclude(payment_status=Bill.PaymentStatus.CANCELLED)
            .aggregate(
                due=Coalesce(Sum(F("total_amount") - F("paid_amount")), ZERO)
            )["due"]
        )

        # 3. Low-stock pharmacy alert count
        low_stock_medicines = Medicine.objects.filter(
            is_active=True,
            stock_quantity__lte=F("recorder_level"),
        ).count()

        # 4. Today's appointments (single SQL JOIN via select_related)
        today_qs = (
            Appointment.objects.select_related("patient", "doctor", "doctor__department")
            .filter(appointment_date=today)
            .order_by("appointment_time")[:10]
        )
        today_appointments = [
            {
                "id": appt.id,
                "patient_id": appt.patient_id,
                "patient_name": f"{appt.patient.first_name} {appt.patient.last_name}",
                "doctor_id": appt.doctor_id,
                "doctor_name": f"Dr. {appt.doctor.first_name} {appt.doctor.last_name}",
                "department_name": appt.doctor.department.name,
                "appointment_date": appt.appointment_date,
                "appointment_time": appt.appointment_time.strftime("%H:%M:%S"),
                "formatted_time": appt.appointment_time.strftime("%I:%M %p"),
                "status": appt.status,
                "reason": appt.reason,
            }
            for appt in today_qs
        ]

        # 5. Recent patients
        recent_patients_qs = Patient.objects.filter(is_active=True).order_by("-created_at")[:5]
        recent_patients = [
            {
                "id": p.id,
                "full_name": p.full_name,
                "age": p.age(),
                "gender": p.gender,
                # "phone": p.phone,
                "disease": p.disease,
                "created_at": p.created_at,
            }
            for p in recent_patients_qs
        ]

        return Response(
            {
                "cards": {
                    "total_doctors": total_doctors,
                    "available_doctors": available_doctors,
                    "total_patients": total_patients,
                    "total_departments": total_departments,
                    "total_appointments": appointment_stats["total"],
                    "today_appointments_count": appointment_stats["today_count"],
                    "pending_appointments": appointment_stats["pending_count"],
                    "total_revenue": f"{total_revenue:.2f}",
                    "pending_dues": f"{pending_dues:.2f}",
                    "low_stock_medicines": low_stock_medicines,
                },
                "today_appointments": today_appointments,
                "recent_patients": recent_patients,
            }
        )


class ReportsOverviewAPIView(APIView):
    """Date-filtered financial and operational analytics for the Reports page."""

    def _parse_date(self, date_str, field_name):
        try:
            return date.fromisoformat(date_str)
        except ValueError:
            raise ValueError(f"Invalid '{field_name}' format. Expected YYYY-MM-DD.")

    def get(self, request):
        today = timezone.localdate()
        start_param = request.query_params.get("start_date")
        end_param = request.query_params.get("end_date")

        try:
            end_date = self._parse_date(end_param, "end_date") if end_param else today
            start_date = (
                self._parse_date(start_param, "start_date")
                if start_param
                else end_date - timedelta(days=29)
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if start_date > end_date:
            return Response(
                {"detail": "'start_date' cannot be after 'end_date'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tz = timezone.get_current_timezone()
        start_dt = timezone.make_aware(datetime.combine(start_date, time.min), tz)
        end_dt = timezone.make_aware(datetime.combine(end_date, time.max), tz)

        # 1. Billing & revenue summary in range
        bills_in_range = Bill.objects.filter(created_at__range=(start_dt, end_dt)).exclude(
            payment_status=Bill.PaymentStatus.CANCELLED
        )
        bill_stats = bills_in_range.aggregate(
            bills_count=Count("id"),
            paid_bills_count=Count("id", filter=Q(payment_status=Bill.PaymentStatus.PAID)),
            unpaid_or_partial_count=Count(
                "id",
                filter=Q(
                    payment_status__in=[
                        Bill.PaymentStatus.UNPAID,
                        Bill.PaymentStatus.PARTIAL,
                    ]
                ),
            ),
            total_billed=Coalesce(Sum("total_amount"), ZERO),
            pending_dues=Coalesce(Sum(F("total_amount") - F("paid_amount")), ZERO),
        )

        payments_in_range = Payment.objects.filter(paid_at__range=(start_dt, end_dt))
        total_collected = payments_in_range.aggregate(
            total=Coalesce(Sum("amount"), ZERO)
        )["total"]

        # 2. Revenue by payment method
        method_rows = (
            payments_in_range.values("payment_method")
            .annotate(
                total=Coalesce(Sum("amount"), ZERO),
                transactions=Count("id"),
            )
            .order_by("-total")
        )
        revenue_by_payment_method = [
            {
                "payment_method": row["payment_method"],
                "total": f"{row['total']:.2f}",
                "transactions": row["transactions"],
            }
            for row in method_rows
        ]

        # 3. Revenue by department
        dept_rows = (
            payments_in_range.values(
                department_id=F("bill__appointment__doctor__department_id"),
                department_name=F("bill__appointment__doctor__department__name"),
            )
            .annotate(
                total_revenue=Coalesce(Sum("amount"), ZERO),
                payments_count=Count("id"),
            )
            .order_by("-total_revenue")
        )
        revenue_by_department = [
            {
                "department_id": row["department_id"],
                "department_name": row["department_name"],
                "total_revenue": f"{row['total_revenue']:.2f}",
                "payments_count": row["payments_count"],
            }
            for row in dept_rows
        ]

        # 4. Appointments breakdown by status
        appt_in_range = Appointment.objects.filter(
            appointment_date__range=(start_date, end_date)
        )
        status_counts = {
            row["status"]: row["count"]
            for row in appt_in_range.values("status").annotate(count=Count("id"))
        }
        appointments_by_status = {
            choice.value: status_counts.get(choice.value, 0)
            for choice in Appointment.Status
        }

        # 5. Doctor performance (two separate queries merged to prevent SQL join fan-out)
        doctor_appts = (
            appt_in_range.values(
                "doctor_id",
                "doctor__first_name",
                "doctor__last_name",
                "doctor__department__name",
            )
            .annotate(
                total_appointments=Count("id"),
                completed_appointments=Count(
                    "id", filter=Q(status=Appointment.Status.COMPLETED)
                ),
            )
            .order_by("-total_appointments")
        )
        doctor_rev_map = {
            row["bill__appointment__doctor_id"]: row["revenue"]
            for row in payments_in_range.values("bill__appointment__doctor_id").annotate(
                revenue=Coalesce(Sum("amount"), ZERO)
            )
        }
        doctor_performance = [
            {
                "doctor_id": row["doctor_id"],
                "doctor_name": f"Dr. {row['doctor__first_name']} {row['doctor__last_name']}",
                "department_name": row["doctor__department__name"],
                "total_appointments": row["total_appointments"],
                "completed_appointments": row["completed_appointments"],
                "collected_revenue": f"{doctor_rev_map.get(row['doctor_id'], Decimal('0.00')):.2f}",
            }
            for row in doctor_appts
        ]

        # 6. Daily revenue trend (timezone-safe for MySQL on Windows)
        daily_totals = defaultdict(Decimal)
        for paid_at, amount in payments_in_range.values_list("paid_at", "amount"):
            local_day = timezone.localtime(paid_at).date().isoformat()
            daily_totals[local_day] += amount

        daily_revenue = [
            {"date": day, "revenue": f"{daily_totals[day]:.2f}"}
            for day in sorted(daily_totals.keys())
        ]

        return Response(
            {
                "date_range": {
                    "start_date": start_date.isoformat(),
                    "end_date": end_date.isoformat(),
                },
                "revenue_summary": {
                    "bills_count": bill_stats["bills_count"],
                    "paid_bills_count": bill_stats["paid_bills_count"],
                    "unpaid_or_partial_count": bill_stats["unpaid_or_partial_count"],
                    "total_billed": f"{bill_stats['total_billed']:.2f}",
                    "total_collected": f"{total_collected:.2f}",
                    "pending_dues": f"{bill_stats['pending_dues']:.2f}",
                },
                "revenue_by_payment_method": revenue_by_payment_method,
                "revenue_by_department": revenue_by_department,
                "appointments_by_status": appointments_by_status,
                "doctor_performance": doctor_performance,
                "daily_revenue": daily_revenue,
            }
        )