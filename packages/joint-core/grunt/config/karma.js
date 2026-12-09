const dependencies = require('../resources/dependencies');
const modules = require('../resources/esm');
const coverageThresholds = require('../../coverage.json');

// Which path should .lcov files record as root they are relative to?
// - SonarQube (`.github/workflows/sonar.yml`) needs this to be the repo root
const REPOSITORY_ROOT = '../..';

module.exports = function(grunt) {

    function karmaPreprocessors(files) {
        const preprocessors = ['sourcemap', 'coverage'];
        return files.reduce(function(files, file) {
            files[file] = preprocessors;
            return files;
        }, {});
    }

    function karmaCoverageReporters(name) {
        let reporters;
        let reporter = process.env.COVERAGE_REPORTER || '';
        if (!reporter && grunt.cli.tasks.indexOf('test:coverage') !== -1) {
            reporter = 'html';
        }
        switch (reporter) {
            case 'lcov':
                reporters = [{ type: 'lcovonly', subdir: '.', file: 'lcov.info', projectRoot: REPOSITORY_ROOT }];
                break;
            case 'html':
                reporters = [{ type: 'html', subdir: '.' }];
                break;
            case '':
                reporters = [{ type: 'text-summary' }];
                break;
            default:
                grunt.log.error(`Invalid COVERAGE_REPORTER "${reporter}". Use "lcov" or "html".`);
                process.exit(1);
                return;
        }
        return { dir: `coverage/${name}`, reporters, check: coverageThresholds[name] };
    }

    // The files of the `joint` suite. The setup files are loaded before the tests.
    function jointFiles(setupFiles = []) {
        return [
            dependencies,
            modules.geometry.test,
            modules.vectorizer.test,
            modules.joint.test,
            'test/utils.js',
            ...setupFiles,
            'test/jointjs/**/*.js'
        ];
    }

    const config = {
        options: {
            basePath: '',
            autoWatch: false,
            frameworks: ['sinon', 'qunit'],
            browsers: ['ChromeHeadless_custom'],
            customLaunchers: {
                ChromeHeadless_custom: {
                    base: 'ChromeHeadless',
                    flags: [
                        '--no-sandbox',
                        '--headless',
                        '--disable-gpu',
                        '--disable-dev-shm-usage',
                        // Keep macOS from asking for the keychain password on launch
                        '--use-mock-keychain'
                    ]
                }
            },
            reporters: ['progress', 'coverage'],
            // Change to false when debugging
            singleRun: true,
            exclude: [
                'test/**/require.js'
            ]
        },
        geometry: {
            options: {
                files: [
                    modules.geometry.test,
                    'test/geometry/*.js'
                ],
                preprocessors: karmaPreprocessors([modules.geometry.test]),
                coverageReporter: karmaCoverageReporters('geometry')
            },
        },
        vectorizer: {
            options: {
                files: [
                    modules.geometry.test,
                    modules.vectorizer.test,
                    'test/geometry/*.js',
                    'test/vectorizer/*.js',
                ],
                preprocessors: karmaPreprocessors([modules.vectorizer.test]),
                coverageReporter: karmaCoverageReporters('vectorizer')
            }
        },
        joint: {
            options: {
                // The suite runs under a Content Security Policy that forbids
                // inline styles, so `test/jointjs/csp.js` can prove the library
                // needs none. Scoped to `context.html`, the document the tests
                // execute in: Karma's own runner frame carries an inline
                // `<style>` and must stay unrestricted. `script-src` is left
                // alone too, since `context.html` carries Karma's inline
                // bootstrap and scripts are not what this checks.
                customHeaders: [{
                    match: 'context\\.html$',
                    name: 'Content-Security-Policy',
                    value: [
                        // Everything the library might reach for is same-origin
                        // or nothing at all: no network, no fonts, no media.
                        'default-src \'self\'',
                        // Karma's own bootstrap in `context.html` is inline, and
                        // its instrumentation evaluates code.
                        'script-src \'self\' \'unsafe-inline\' \'unsafe-eval\'',
                        // A paper background can be a data URI, which most
                        // policies allow for images.
                        'img-src \'self\' data:',
                        'style-src \'self\' \'report-sample\''
                    ].join('; ')
                }],
                files: jointFiles(),
                preprocessors: karmaPreprocessors([modules.joint.test]),
                coverageReporter: karmaCoverageReporters('joint')
            }
        }
    };

    // The `joint` suite once more, with the experimental `immutable` option of
    // the graph on by default (see `test/immutable.js`). The coverage is measured
    // by the `joint` target only.
    config.jointImmutable = {
        options: {
            ...config.joint.options,
            files: jointFiles(['test/immutable.js']),
            preprocessors: {},
            reporters: ['progress']
        }
    };

    return config;
};
