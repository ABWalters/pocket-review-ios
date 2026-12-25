Pod::Spec.new do |s|
  s.name           = 'ReadthroughKeys'
  s.version        = '1.0.0'
  s.summary        = 'Hardware keyboard shortcuts for iPad, through UIKeyCommand.'
  s.description    = 'Hardware keyboard shortcuts for iPad, through UIKeyCommand.'
  s.author         = ''
  s.homepage       = 'https://github.com/ABWalters/readthrough'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
end
