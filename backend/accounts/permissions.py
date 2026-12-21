from rest_framework.permissions import BasePermission, SAFE_METHODS
from .models import UserProfile


def get_user_role(user):
    if not user or not user.is_authenticated:
        return None
    if hasattr(user, "profile"):
        return user.profile.role
    if user.is_superuser:
        return UserProfile.Role.ADMIN
    return UserProfile.Role.PATIENT


class IsAdminRole(BasePermission):
    """Full access for Admins only."""

    def has_permission(self, request, view):
        return get_user_role(request.user) == UserProfile.Role.ADMIN


class IsHospitalStaff(BasePermission):
    """Access for Admin, Doctor, and Receptionist."""

    ALLOWED_ROLES = {
        UserProfile.Role.ADMIN,
        UserProfile.Role.DOCTOR,
        UserProfile.Role.RECEPTIONIST,
    }

    def has_permission(self, request, view):
        return get_user_role(request.user) in self.ALLOWED_ROLES


class IsAdminOrReadOnly(BasePermission):
    """Any authenticated user can read; only Admin can create/update/delete."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        return get_user_role(request.user) == UserProfile.Role.ADMIN


class IsAdminOrReceptionistWrite(BasePermission):
    """Staff can read; Admin and Receptionist can write."""

    READ_ROLES = {
        UserProfile.Role.ADMIN,
        UserProfile.Role.DOCTOR,
        UserProfile.Role.RECEPTIONIST,
    }
    WRITE_ROLES = {
        UserProfile.Role.ADMIN,
        UserProfile.Role.RECEPTIONIST,
    }

    def has_permission(self, request, view):
        role = get_user_role(request.user)
        if request.method in SAFE_METHODS:
            return role in self.READ_ROLES
        return role in self.WRITE_ROLES


class IsDoctorOrAdminWrite(BasePermission):
    """Any authenticated user can read; Admin and Doctor can write."""

    WRITE_ROLES = {
        UserProfile.Role.ADMIN,
        UserProfile.Role.DOCTOR,
    }

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        return get_user_role(request.user) in self.WRITE_ROLES