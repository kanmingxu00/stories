Pod::Spec.new do |s|
  s.name           = 'NoURLCache'
  s.version        = '1.0.0'
  s.summary        = 'Keeps requests and answers out of the iPhone disk cache'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Stories'
  s.homepage       = 'https://example.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'Expo'
  s.dependency 'ExpoModulesCore'
  s.dependency 'React-Core'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
