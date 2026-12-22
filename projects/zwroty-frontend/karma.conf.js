// Karma configuration file, see link for more information
// https://karma-runner.github.io/1.0/config/configuration-file.html
// Szablon orkiestratora (templates/produkt/frontend, 0.19.0): ChromeHeadless bez okna i reporter JUnit, zeby skill testy-angular
// i bramka `testy` czytaly wynik z reports/junit/testy.xml, nie z logu. Przegladarke z oknem wlaczasz flaga: ng test --browsers=Chrome.

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
      require('karma-junit-reporter'),
      require('@angular-devkit/build-angular/plugins/karma')
    ],
    client: {
      jasmine: {
        // https://jasmine.github.io/api/edge/Configuration.html
      },
    },
    jasmineHtmlReporter: {
      suppressAll: true // removes the duplicated traces
    },
    coverageReporter: {
      dir: require('path').join(__dirname, './coverage/zwroty-frontend'),
      subdir: '.',
      reporters: [
        { type: 'html' },
        { type: 'text-summary' }
      ]
    },
    junitReporter: {
      outputDir: 'reports/junit',
      outputFile: 'testy.xml',
      useBrowserName: false
    },
    reporters: ['progress', 'junit'],
    browsers: ['ChromeHeadless'],
    restartOnFileChange: true
  });
};
