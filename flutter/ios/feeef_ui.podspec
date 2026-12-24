Pod::Spec.new do |s|
  s.name = 'feeef_ui'
  s.version = '0.0.1'
  s.summary = 'The native part of the Feeef UI kit for Flutter.'
  s.homepage = 'https://feeef.dev'
  s.license = { :type => 'Proprietary' }
  s.author = 'Feeef'
  s.source = { :path => '.' }
  s.source_files = 'feeef_ui/Sources/feeef_ui/**/*.swift'
  s.dependency 'Flutter'
  s.platform = :ios, '15.0'
  s.swift_version = '5.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
