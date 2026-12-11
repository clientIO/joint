module.exports = function(grunt) {

    return {
        'default': [
            'install'
        ],
        'install': [
            'shell:rollup-dist',
            'build',
            'uglify:all'
        ],
        'build': [
            'build:joint'
        ],
        'dist': [
            'clean:dist',
            'dist:prepare',
            'copy:dist',
        ],
        // dry dist - create dist files into the build folder - including min files
        'dist:prepare':[
            'clean:build',
            'build:joint',
            'shell:rollup-dist',
            'uglify:all'
        ],
        'build:joint': [
            'shell:rollup-joint',
            'shell:dts-generator',
            'newer:concat:types'
        ],
        'uglify:all':[
            'newer:uglify:deps',
            'newer:uglify:geometry',
            'newer:uglify:vectorizer',
            'newer:uglify:joint',
            'newer:uglify:jointNoWrap',
            'newer:uglify:plugins'
        ],

        // TESTS
        'test': [
            'shell:rollup-test-bundle',
            'test:server',
            'test:client',
            'test:ts'
        ],
        'test:server': ['shell:mocha-server'],
        'test:client': [
            'test:src',
            'test:bundles'
        ],
        'test:src': [
            'chrome-bin',
            'karma:geometry',
            'karma:vectorizer',
            'karma:joint',
            'karma:jointImmutable'
        ],
        'test:bundles': [
            'qunit:joint',
            'qunit:vectorizer',
            'qunit:geometry'
        ],
        'test:ts': [
            'shell:ts-test',
            'shell:ts-test-exports'
        ],
        'test:coverage': [
            'shell:rollup-test-bundle',
            'test:src'
        ],
    };
};
