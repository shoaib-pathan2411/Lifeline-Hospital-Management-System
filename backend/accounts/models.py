from django.db import models
from django.contrib.auth.models import User
from hospital.models import Patient, Doctor
from django.db.models.signals import post_save
from django.dispatch import receiver
# Create your models here.

class UserProfile(models.Model):
    class Role(models.TextChoices):
        ADMIN = 'admin', 'Admin'
        DOCTOR = 'doctor', 'Doctor'
        PATIENT = 'patient', 'Patient'
        RECEPTIONIST = 'receptionist', 'Receptionist'
        
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile',)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.PATIENT,)
    phone = models.CharField(max_length=15, blank=True, default="")
    doctor = models.OneToOneField(Doctor, on_delete=models.SET_NULL, null=True, blank=True, related_name='user_profile')
    patient = models.OneToOneField(Patient, on_delete=models.SET_NULL, null=True, blank=True, related_name='user_profile')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['role'])
        ]

    def __str__(self):
        return f"{self.user.username} - {self.role}"
    

@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        default_role = (
            UserProfile.Role.ADMIN
            if instance.is_superuser
            else UserProfile.Role.PATIENT
                        
        )
        UserProfile.objects.get_or_create(
            user=instance,
            defaults={"role": default_role},
        )