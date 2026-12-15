variable "project_id" {
  description = "Google Cloud / Firebase project id that owns the Android API key."
  type        = string
}

variable "key_uid" {
  description = "Id of the existing Firebase Android API key (the last part of its resource name). Found automatically by the drift workflow."
  type        = string
}

variable "android_package_name" {
  description = "Android application id allowed to use the key."
  type        = string
  default     = "com.dirzaaulia.footballclips"
}

variable "android_sha1_fingerprints" {
  description = "SHA-1 fingerprints (upload key and Play app-signing key) allowed to use the key. Public values, safe to commit."
  type        = list(string)
}

variable "firebase_api_services" {
  description = "Optional extra layer: Google APIs the key may call. Empty means no API limit (the app restriction alone already blocks other apps). Fill it only after checking which APIs the app uses, or the app can break."
  type        = list(string)
  default     = []
}
