Pod::Spec.new do |s|
  s.name = 'LectioTextRecognition'
  s.version = '1.0.0'
  s.summary = 'Reconocimiento local de citas con Google ML Kit'
  s.description = s.summary
  s.license = { :type => 'UNLICENSED' }
  s.author = 'Lectio'
  s.homepage = 'https://developers.google.com/ml-kit/vision/text-recognition/v2'
  s.source = { :git => 'https://developers.google.com/ml-kit' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.dependency 'ExpoModulesCore'
  s.dependency 'GoogleMLKit/TextRecognition', '8.0.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
