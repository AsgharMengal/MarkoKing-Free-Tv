# Keep Gson serialized data models
-keepclassmembers class com.markoking.livetv.model.** { *; }
-keepattributes Signature, *Annotation*

# Media3 & OkHttp
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class androidx.media3.** { *; }
