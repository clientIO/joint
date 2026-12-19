module.exports = function(grunt) {

    // JointJS banner.
    // - see also `joint-layout-directed-graph/rollup.config.mjs`
    const template = '/*! <%= pkg.title %> v<%= pkg.version %> (<%= grunt.template.today("yyyy-mm-dd") %>) - <%= pkg.description %>\n\nCopyright (c) 2013-2026 client IO\nReleased under the MIT License.\n\nThird-party notices: see the THIRD-PARTY-NOTICES file of the @joint/core package.\n*/\n\n';

    const opt = {
        data: {
            pkg: require('./utils')(grunt).pkg
        }
    };
    return grunt.template.process(template, opt);
};
