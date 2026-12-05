import ExpoModulesCore
import MLKitVision
import MLKitTextRecognition
import UIKit

public class LectioTextRecognitionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LectioTextRecognition")

    AsyncFunction("recognizeText") { (uri: String, promise: Promise) in
      guard let url = URL(string: uri), url.isFileURL,
            let image = UIImage(contentsOfFile: url.path) else {
        promise.reject("ERR_OCR_IMAGE", "No se pudo leer la foto. Elige otra imagen.")
        return
      }

      let visionImage = VisionImage(image: image)
      visionImage.orientation = image.imageOrientation
      let recognizer = TextRecognizer.textRecognizer(options: TextRecognizerOptions())
      recognizer.process(visionImage) { result, error in
        // Mantener la imagen y el reconocedor vivos hasta finalizar la tarea.
        _ = (recognizer, visionImage)
        if error != nil {
          promise.reject("ERR_OCR_RECOGNITION", "No se pudo extraer el texto. Intenta otra vez.")
        } else {
          promise.resolve(result?.text ?? "")
        }
      }
    }
  }
}
