import { useEffect, useState } from "react";
import { KeyRound, UserCircle } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { extractApiError } from "../utils/errors";

export default function Profile() {
  const { user, refreshUser } = useAuth();

  const [profileForm, setProfileForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");

  const [passwordForm, setPasswordForm] = useState({
    old_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    if (user) {
      setProfileForm({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSuccess("");
    setProfileError("");
    try {
      await api.patch("/auth/profile/", profileForm);
      await refreshUser();
      setProfileSuccess("Profile updated successfully.");
    } catch (err) {
      setProfileError(extractApiError(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordSuccess("");
    setPasswordError("");

    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await api.post("/auth/change-password/", {
        old_password: passwordForm.old_password,
        new_password: passwordForm.new_password,
      });
      setPasswordSuccess("Password changed successfully.");
      setPasswordForm({
        old_password: "",
        new_password: "",
        confirm_password: "",
      });
    } catch (err) {
      setPasswordError(extractApiError(err, "Failed to change password."));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <UserCircle size={26} />
            <span>My Profile</span>
          </h1>
          <p className="page-subtitle">
            Manage your personal account information and security settings
          </p>
        </div>
      </div>

      <div className="profile-grid">
        {/* Account Details Card */}
        <section className="page-card">
          <div className="profile-summary">
            <div>
              <h2 className="section-title">Account Information</h2>
              <small className="text-muted">
                Username: <strong>@{user?.username}</strong> · Joined{" "}
                {user?.date_joined
                  ? new Date(user.date_joined).toLocaleDateString("en-IN")
                  : "—"}
              </small>
            </div>
            <span className={`role-pill role-${user?.role}`}>{user?.role}</span>
          </div>

          {profileSuccess && (
            <div className="alert-success">{profileSuccess}</div>
          )}
          {profileError && <div className="alert-error">{profileError}</div>}

          <form onSubmit={handleProfileSubmit} className="modal-form">
            <div className="form-grid-2">
              <div className="form-group">
                <label>First Name</label>
                <input
                  type="text"
                  value={profileForm.first_name}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      first_name: e.target.value,
                    })
                  }
                />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input
                  type="text"
                  value={profileForm.last_name}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      last_name: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, email: e.target.value })
                }
              />
            </div>

            <div className="form-group">
              <label>Phone</label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, phone: e.target.value })
                }
              />
            </div>

            <div>
              <button
                type="submit"
                className="btn-primary"
                disabled={savingProfile}
              >
                {savingProfile ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </section>

        {/* Change Password Card */}
        <section className="page-card">
          <h2 className="section-title" style={{ marginBottom: "16px" }}>
            <KeyRound size={20} />
            <span>Change Password</span>
          </h2>

          {passwordSuccess && (
            <div className="alert-success">{passwordSuccess}</div>
          )}
          {passwordError && <div className="alert-error">{passwordError}</div>}

          <form onSubmit={handlePasswordSubmit} className="modal-form">
            <div className="form-group">
              <label>Current Password *</label>
              <input
                type="password"
                value={passwordForm.old_password}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    old_password: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label>New Password (min 8 characters) *</label>
              <input
                type="password"
                minLength={8}
                value={passwordForm.new_password}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    new_password: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label>Confirm New Password *</label>
              <input
                type="password"
                minLength={8}
                value={passwordForm.confirm_password}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    confirm_password: e.target.value,
                  })
                }
                required
              />
            </div>

            <div>
              <button
                type="submit"
                className="btn-primary"
                disabled={savingPassword}
              >
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}