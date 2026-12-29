Pod::Spec.new do |s|
  s.name = 'first_page'
  s.version = '0.0.1'
  s.summary = 'Opens a new install on the page that led to it.'
  s.homepage = 'https://feeef.dev'
  s.license = { :type => 'Proprietary' }
  s.author = 'Feeef'
  s.source = { :path => '.' }
  s.source_files = 'first_page/Sources/first_page/**/*.swift'
  s.dependency 'Flutter'
  s.platform = :ios, '15.0'
  s.swift_version = '5.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
