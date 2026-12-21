from django.contrib import admin
from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "role", "phone", "doctor", "patient", "created_at")
    list_filter = ("role",)
    search_fields = ("user__username", "user__email", "user__first_name", "phone")
