import packageJson from './package.json' with { type: 'json' };
import banner from 'rollup-plugin-banner2';
import terser from '@rollup/plugin-terser';
import { nodeResolve } from '@rollup/plugin-node-resolve';

// JointJS banner.
// - see `joint-core/grunt/resources/banner.js`
const today = new Date();
const formattedDate = `${today.toLocaleDateString('en-US', { year: 'numeric' })}-${today.toLocaleDateString('en-US', { month: '2-digit' })}-${today.toLocaleDateString('en-US', { day: '2-digit' })}`;
const bannerText = `/*! ${packageJson.title} v${packageJson.version} (${formattedDate}) - ${packageJson.description}\n\nCopyright (c) 2013-2026 client IO\nReleased under the MIT License.\n*/\n\n`;

const input = ['./dist/esm/index.mjs'];

export default [
    {
        input,
        external: [
            '@joint/core',
            'libavoid-js'
        ],
        output: [
            {
                file: 'dist/umd/index.js',
                format: 'umd',
                name: 'joint.routers.avoid',
                extend: true,
                globals: {
                    '@joint/core': 'joint',
                    'libavoid-js': 'libavoidJs'
                },
                plugins: [
                    banner(() => bannerText)
                ]
            },
            {
                file: 'dist/umd/index.min.js',
                format: 'umd',
                name: 'joint.routers.avoid',
                extend: true,
                globals: {
                    '@joint/core': 'joint',
                    'libavoid-js': 'libavoidJs'
                },
                plugins: [
                    terser({ format: { ascii_only: true }}),
                    banner(() => bannerText)
                ]
            },
        ],
        plugins: [
            nodeResolve({
                preferBuiltins: false
            })
        ]
    }
];
