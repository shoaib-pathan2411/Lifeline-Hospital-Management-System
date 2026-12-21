from django.db import models

from appointments.models import Appointment

# Create your models here.

class Medicine(models.Model):
    class Category(models.TextChoices):
        TABLET = 'tablet', 'Tablet'
        CAPSULE = 'capsule', 'Capsule'
        SYRUP = 'syrup', 'Syrup'
        INJECTION = 'injection', 'Injection'
        OINTMENT = 'ointment', 'Ointment'
        OTHERS = 'other', 'Other'
        
    name = models.CharField(max_length=100, unique=True)
    generic_name = models.CharField(max_length=100, blank=True, null=True)
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.TABLET)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    stock_quantity = models.PositiveIntegerField(default=0)
    recorder_level = models.PositiveIntegerField(default=10)
    expiry_date = models.DateField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['name']
        indexes = [
            models.Index(fields=['category', 'is_active']),
            models.Index(fields=['stock_quantity']),
        ]
        
    @property
    def is_low_stock(self):
        return self.stock_quantity <= self.recorder_level
    
    def __str__(self):
        return f"{self.name} {self.category}"
    

class Prescription(models.Model):
    appointment = models.OneToOneField(Appointment, on_delete=models.PROTECT, related_name='prescription')
    diagnosis = models.TextField()
    advice = models.TextField(blank=True, null=True)
    follow_up_date = models.DateField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"Prescription #{self.id} for Appointment #{self.appointment_id}"
    
    
class PrescriptionItem(models.Model):
    prescription = models.ForeignKey(Prescription, on_delete=models.PROTECT, related_name='items')
    medicine = models.ForeignKey(Medicine, on_delete=models.PROTECT, related_name='prescription_items')
    dosage = models.CharField(max_length=100)
    duration_days = models.PositiveIntegerField()
    quantity = models.PositiveSmallIntegerField()
    instructions = models.TextField(max_length=200, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['prescription', 'medicine'], name='unique_prescription_medicine')
        ]
        
    def __str__(self):
        return f"{self.medicine.name} - {self.quantity}"