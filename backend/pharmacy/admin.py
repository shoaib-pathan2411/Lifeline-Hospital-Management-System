from django.contrib import admin

from .models import Medicine, Prescription, Prescription, PrescriptionItem

# Register your models here.

admin.site.register(Medicine)
admin.site.register(Prescription)
admin.site.register(PrescriptionItem)