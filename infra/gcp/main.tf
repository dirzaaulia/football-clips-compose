# The existing Firebase Android key is adopted with `tofu import` (see docs/SECURITY_AUTOMATION.md),
# then locked to this app and to the Firebase APIs it needs. A leaked key is useless anywhere else.
resource "google_apikeys_key" "firebase_android" {
  name         = var.key_uid
  display_name = "Android key (auto created by Firebase)"
  project      = var.project_id

  restrictions {
    android_key_restrictions {
      allowed_applications {
        package_name     = var.android_package_name
        sha1_fingerprint = var.android_sha1_fingerprints[0]
      }

      dynamic "allowed_applications" {
        for_each = slice(var.android_sha1_fingerprints, 1, length(var.android_sha1_fingerprints))
        content {
          package_name     = var.android_package_name
          sha1_fingerprint = allowed_applications.value
        }
      }
    }

    dynamic "api_targets" {
      for_each = var.firebase_api_services
      content {
        service = api_targets.value
      }
    }
  }
}
