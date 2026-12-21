from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from hospital.models import Doctor, Patient
from .models import UserProfile


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        profile, _ = UserProfile.objects.get_or_create(
            user=user,
            defaults={
                "role": UserProfile.Role.ADMIN
                if user.is_superuser
                else UserProfile.Role.PATIENT
            },
        )
        token["username"] = user.username
        token["role"] = profile.role
        return token

    def validate(self, attrs):
        identifier = attrs.get("username", "").strip()
        if "@" in identifier:
            matched_user = User.objects.filter(email__iexact=identifier).first()
            if matched_user:
                attrs["username"] = matched_user.username

        data = super().validate(attrs)
        profile, _ = UserProfile.objects.get_or_create(
            user=self.user,
            defaults={
                "role": UserProfile.Role.ADMIN
                if self.user.is_superuser
                else UserProfile.Role.PATIENT
            },
        )
        data["user"] = {
            "id": self.user.id,
            "username": self.user.username,
            "email": self.user.email,
            "first_name": self.user.first_name,
            "last_name": self.user.last_name,
            "role": profile.role,
            "phone": profile.phone,
            "doctor": profile.doctor_id,
            "patient": profile.patient_id,
        }
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True, write_only=True)
    role = serializers.CharField(source="profile.role", read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "phone",
            "role",
        ]
        read_only_fields = ["id", "role"]

    def validate_email(self, value):
        if value and User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        phone = validated_data.pop("phone", "")
        password = validated_data.pop("password")

        with transaction.atomic():
            user = User.objects.create_user(password=password, **validated_data)
            profile, _ = UserProfile.objects.get_or_create(user=user)
            profile.role = UserProfile.Role.PATIENT
            profile.phone = phone
            profile.save(update_fields=["role", "phone", "updated_at"])
        return user


class ProfileSerializer(serializers.ModelSerializer):
    role = serializers.CharField(source="profile.role", read_only=True)
    phone = serializers.CharField(
        source="profile.phone", max_length=15, required=False, allow_blank=True
    )
    doctor = serializers.IntegerField(source="profile.doctor_id", read_only=True)
    patient = serializers.IntegerField(source="profile.patient_id", read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "phone",
            "doctor",
            "patient",
            "is_active",
            "date_joined",
        ]
        read_only_fields = ["id", "username", "role", "is_active", "date_joined"]

    def validate_email(self, value):
        if value and User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("profile", {})
        with transaction.atomic():
            for attr, val in validated_data.items():
                setattr(instance, attr, val)
            instance.save()

            if profile_data:
                profile, _ = UserProfile.objects.get_or_create(user=instance)
                for attr, val in profile_data.items():
                    setattr(profile, attr, val)
                profile.save()
        return instance


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        validate_password(value, user=self.context["request"].user)
        return value


class UserManagementSerializer(serializers.ModelSerializer):
    """Admin-only serializer for the 'All Users' page."""

    password = serializers.CharField(write_only=True, required=False, min_length=8)
    role = serializers.ChoiceField(
        choices=UserProfile.Role.choices,
        source="profile.role",
        default=UserProfile.Role.RECEPTIONIST,
    )
    phone = serializers.CharField(
        source="profile.phone", max_length=15, required=False, allow_blank=True
    )
    doctor = serializers.PrimaryKeyRelatedField(
        queryset=Doctor.objects.all(),
        source="profile.doctor",
        required=False,
        allow_null=True,
    )
    patient = serializers.PrimaryKeyRelatedField(
        queryset=Patient.objects.all(),
        source="profile.patient",
        required=False,
        allow_null=True,
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "role",
            "phone",
            "doctor",
            "patient",
            "is_active",
            "date_joined",
        ]
        read_only_fields = ["id", "date_joined"]

    def validate_email(self, value):
        qs = User.objects.filter(email__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if value and qs.exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, attrs):
        password = attrs.get("password")
        if self.instance is None and not password:
            raise serializers.ValidationError(
                {"password": "Password is required when creating a user."}
            )
        if password:
            validate_password(password)
        return attrs

    def create(self, validated_data):
        profile_data = validated_data.pop("profile", {})
        password = validated_data.pop("password")

        with transaction.atomic():
            user = User.objects.create_user(password=password, **validated_data)
            profile, _ = UserProfile.objects.get_or_create(user=user)
            for attr, val in profile_data.items():
                setattr(profile, attr, val)
            profile.save()
        return user

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("profile", {})
        password = validated_data.pop("password", None)

        with transaction.atomic():
            for attr, val in validated_data.items():
                setattr(instance, attr, val)
            if password:
                instance.set_password(password)
            instance.save()

            profile, _ = UserProfile.objects.get_or_create(user=instance)
            for attr, val in profile_data.items():
                setattr(profile, attr, val)
            profile.save()
        return instance