from django.contrib import admin
from .models import Bill, Payment


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = ("paid_at",)


@admin.register(Bill)
class BillAdmin(admin.ModelAdmin):
    list_display = (
        "bill_number",
        "patient",
        "appointment",
        "total_amount",
        "paid_amount",
        "payment_status",
        "created_at",
    )
    list_filter = ("payment_status", "created_at")
    search_fields = (
        "bill_number",
        "patient__first_name",
        "patient__last_name",
    )
    inlines = [PaymentInline]


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "bill", "amount", "payment_method", "transaction_reference", "paid_at")
    list_filter = ("payment_method", "paid_at")
    search_fields = ("bill__bill_number", "transaction_reference")
