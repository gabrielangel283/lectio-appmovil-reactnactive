package expo.modules.lectiotextrecognition

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LectioTextRecognitionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LectioTextRecognition")

    AsyncFunction("recognizeText") { uriString: String, promise: Promise ->
      val context = appContext.reactContext
      val uri = Uri.parse(uriString)
      if (context == null || uri.scheme !in listOf("file", "content")) {
        promise.reject("ERR_OCR_IMAGE", "Selecciona una imagen local válida.", null)
        return@AsyncFunction
      }

      try {
        // fromFilePath interpreta la orientación EXIF de la fotografía original.
        val image = InputImage.fromFilePath(context, uri)
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        try {
          recognizer.process(image)
            .addOnSuccessListener { result -> promise.resolve(result.text) }
            .addOnFailureListener { error ->
              promise.reject("ERR_OCR_RECOGNITION", "No se pudo extraer el texto. Intenta otra vez.", error)
            }
            .addOnCompleteListener { recognizer.close() }
        } catch (error: Exception) {
          recognizer.close()
          throw error
        }
      } catch (error: Exception) {
        promise.reject("ERR_OCR_IMAGE", "No se pudo leer la foto. Elige otra imagen.", error)
      }
    }
  }
}
