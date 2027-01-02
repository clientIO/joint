// The functions of Vectorizer that work with path data as a string.
// They do not need the DOM, so they are available even when SVG is not supported.

const { PI, cos, sin, min } = Math;

/**
 * @param {number} innerRadius
 * @param {number} outerRadius
 * @param {number} startAngle - in radians
 * @param {number} endAngle - in radians
 * @returns {string}
 * @description Creates the path data of a slice of a circle (a pie or a donut segment).
 * Inspired by d3.js https://github.com/mbostock/d3/blob/master/src/svg/arc.js
 */
export function createSlicePathData(innerRadius, outerRadius, startAngle, endAngle) {

    var svgArcMax = 2 * PI - 1e-6;
    var r0 = innerRadius;
    var r1 = outerRadius;
    var a0 = startAngle;
    var a1 = endAngle;
    var da = (a1 < a0 && (da = a0, a0 = a1, a1 = da), a1 - a0);
    var df = da < PI ? '0' : '1';
    var c0 = cos(a0);
    var s0 = sin(a0);
    var c1 = cos(a1);
    var s1 = sin(a1);

    return (da >= svgArcMax)
        ? (r0
            ? 'M0,' + r1
            + 'A' + r1 + ',' + r1 + ' 0 1,1 0,' + (-r1)
            + 'A' + r1 + ',' + r1 + ' 0 1,1 0,' + r1
            + 'M0,' + r0
            + 'A' + r0 + ',' + r0 + ' 0 1,0 0,' + (-r0)
            + 'A' + r0 + ',' + r0 + ' 0 1,0 0,' + r0
            + 'Z'
            : 'M0,' + r1
            + 'A' + r1 + ',' + r1 + ' 0 1,1 0,' + (-r1)
            + 'A' + r1 + ',' + r1 + ' 0 1,1 0,' + r1
            + 'Z')
        : (r0
            ? 'M' + r1 * c0 + ',' + r1 * s0
            + 'A' + r1 + ',' + r1 + ' 0 ' + df + ',1 ' + r1 * c1 + ',' + r1 * s1
            + 'L' + r0 * c1 + ',' + r0 * s1
            + 'A' + r0 + ',' + r0 + ' 0 ' + df + ',0 ' + r0 * c0 + ',' + r0 * s0
            + 'Z'
            : 'M' + r1 * c0 + ',' + r1 * s0
            + 'A' + r1 + ',' + r1 + ' 0 ' + df + ',1 ' + r1 * c1 + ',' + r1 * s1
            + 'L0,0'
            + 'Z');
}

/**
 * @param {object} r
 * @returns {string}
 * @description Converts a rectangle to path data. `r` is an object of the form:
 * `{ x: [number], y: [number], width: [number], height: [number], top-ry: [number], top-ry: [number], bottom-rx: [number], bottom-ry: [number] }`,
 * where `x, y, width, height` are the usual rectangle attributes and [top-/bottom-]rx/ry allows for
 * specifying radius of the rectangle for all its sides (as opposed to the built-in SVG rectangle
 * that has only `rx` and `ry` attributes).
 */
export function rectToPath(r) {

    var d;
    var x = r.x;
    var y = r.y;
    var width = r.width;
    var height = r.height;
    var topRx = min(r.rx || r['top-rx'] || 0, width / 2);
    var bottomRx = min(r.rx || r['bottom-rx'] || 0, width / 2);
    var topRy = min(r.ry || r['top-ry'] || 0, height / 2);
    var bottomRy = min(r.ry || r['bottom-ry'] || 0, height / 2);

    if (topRx || bottomRx || topRy || bottomRy) {
        d = [
            'M', x, y + topRy,
            'v', height - topRy - bottomRy,
            'a', bottomRx, bottomRy, 0, 0, 0, bottomRx, bottomRy,
            'h', width - 2 * bottomRx,
            'a', bottomRx, bottomRy, 0, 0, 0, bottomRx, -bottomRy,
            'v', -(height - bottomRy - topRy),
            'a', topRx, topRy, 0, 0, 0, -topRx, -topRy,
            'h', -(width - 2 * topRx),
            'a', topRx, topRy, 0, 0, 0, -topRx, topRy,
            'Z'
        ];
    } else {
        d = [
            'M', x, y,
            'H', x + width,
            'V', y + height,
            'H', x,
            'V', y,
            'Z'
        ];
    }

    return d.join(' ');
}

/**
 * @param {string} pathData
 * @returns {string}
 * @description Takes a path data string and returns a normalized path data string
 * (`M`, `L`, `C` and `Z` commands only).
 * If the data cannot be parsed, it returns 'M 0 0'.
 * Highly inspired by Raphael Library (www.raphael.com)
 */
export const normalizePathData = (function() {

    var spaces = '\x09\x0a\x0b\x0c\x0d\x20\xa0\u1680\u180e\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u202f\u205f\u3000\u2028\u2029';
    var pathCommand = new RegExp('([a-z])[' + spaces + ',]*((-?\\d*\\.?\\d*(?:e[\\-+]?\\d+)?[' + spaces + ']*,?[' + spaces + ']*)+)', 'ig');
    var pathValues = new RegExp('(-?\\d*\\.?\\d*(?:e[\\-+]?\\d+)?)[' + spaces + ']*,?[' + spaces + ']*', 'ig');

    var math = Math;
    var PI = math.PI;
    var sin = math.sin;
    var cos = math.cos;
    var tan = math.tan;
    var asin = math.asin;
    var sqrt = math.sqrt;
    var abs = math.abs;

    function q2c(x1, y1, ax, ay, x2, y2) {

        var _13 = 1 / 3;
        var _23 = 2 / 3;
        return [(_13 * x1) + (_23 * ax), (_13 * y1) + (_23 * ay), (_13 * x2) + (_23 * ax), (_13 * y2) + (_23 * ay), x2, y2];
    }

    function rotate(x, y, rad) {

        var X = (x * cos(rad)) - (y * sin(rad));
        var Y = (x * sin(rad)) + (y * cos(rad));
        return { x: X, y: Y };
    }

    function a2c(x1, y1, rx, ry, angle, large_arc_flag, sweep_flag, x2, y2, recursive) {
        // for more information of where this math came from visit:
        // http://www.w3.org/TR/SVG11/implnote.html#ArcImplementationNotes
        var _120 = (PI * 120) / 180;
        var rad = (PI / 180) * (+angle || 0);
        var res = [];
        var xy;

        if (!recursive) {
            xy = rotate(x1, y1, -rad);
            x1 = xy.x;
            y1 = xy.y;

            xy = rotate(x2, y2, -rad);
            x2 = xy.x;
            y2 = xy.y;

            var x = (x1 - x2) / 2;
            var y = (y1 - y2) / 2;
            var h = ((x * x) / (rx * rx)) + ((y * y) / (ry * ry));

            if (h > 1) {
                h = sqrt(h);
                rx = h * rx;
                ry = h * ry;
            }

            var rx2 = rx * rx;
            var ry2 = ry * ry;

            var k = ((large_arc_flag == sweep_flag) ? -1 : 1) * sqrt(abs(((rx2 * ry2) - (rx2 * y * y) - (ry2 * x * x)) / ((rx2 * y * y) + (ry2 * x * x))));
            if (!Number.isFinite(k)) {
                // Arc is a single point
                return [x1, y1, x2, y2, x2, y2];
            }

            var cx = ((k * rx * y) / ry) + ((x1 + x2) / 2);
            var cy = ((k * -ry * x) / rx) + ((y1 + y2) / 2);

            var f1 = asin(((y1 - cy) / ry).toFixed(9));
            var f2 = asin(((y2 - cy) / ry).toFixed(9));

            f1 = ((x1 < cx) ? (PI - f1) : f1);
            f2 = ((x2 < cx) ? (PI - f2) : f2);

            if (f1 < 0) f1 = (PI * 2) + f1;
            if (f2 < 0) f2 = (PI * 2) + f2;

            if (sweep_flag && (f1 > f2)) f1 = f1 - (PI * 2);
            if (!sweep_flag && (f2 > f1)) f2 = f2 - (PI * 2);

        } else {
            f1 = recursive[0];
            f2 = recursive[1];
            cx = recursive[2];
            cy = recursive[3];
        }

        var df = f2 - f1;
        if (abs(df) > _120) {
            var f2old = f2;
            var x2old = x2;
            var y2old = y2;
            f2 = f1 + (_120 * ((sweep_flag && (f2 > f1)) ? 1 : -1));
            x2 = cx + (rx * cos(f2));
            y2 = cy + (ry * sin(f2));
            res = a2c(x2, y2, rx, ry, angle, 0, sweep_flag, x2old, y2old, [f2, f2old, cx, cy]);
        }

        df = f2 - f1;

        var c1 = cos(f1);
        var s1 = sin(f1);
        var c2 = cos(f2);
        var s2 = sin(f2);
        var t = tan(df / 4);
        var hx = (4 / 3) * (rx * t);
        var hy = (4 / 3) * (ry * t);
        var m1 = [x1, y1];
        var m2 = [x1 + (hx * s1), y1 - (hy * c1)];
        var m3 = [x2 + (hx * s2), y2 - (hy * c2)];
        var m4 = [x2, y2];

        m2[0] = (2 * m1[0]) - m2[0];
        m2[1] = (2 * m1[1]) - m2[1];

        if (recursive) {
            return [m2, m3, m4].concat(res);
        } else {
            res = [m2, m3, m4].concat(res).join().split(',');
            var newres = [];
            var ii = res.length;
            for (var i = 0; i < ii; i++) {
                newres[i] = (i % 2) ? rotate(res[i - 1], res[i], rad).y : rotate(res[i], res[i + 1], rad).x;
            }
            return newres;
        }
    }

    function parsePathString(pathString) {

        if (!pathString) return null;

        var paramCounts = { a: 7, c: 6, h: 1, l: 2, m: 2, q: 4, s: 4, t: 2, v: 1, z: 0 };
        var data = [];

        String(pathString).replace(pathCommand, function(a, b, c) {

            var params = [];
            var name = b.toLowerCase();
            c.replace(pathValues, function(a, b) {
                if (b) params.push(+b);
            });

            if ((name === 'm') && (params.length > 2)) {
                data.push([b].concat(params.splice(0, 2)));
                name = 'l';
                b = ((b === 'm') ? 'l' : 'L');
            }

            while (params.length >= paramCounts[name]) {
                data.push([b].concat(params.splice(0, paramCounts[name])));
                if (!paramCounts[name]) break;
            }
        });

        return data;
    }

    function pathToAbsolute(pathArray) {

        if (!Array.isArray(pathArray) || !Array.isArray(pathArray && pathArray[0])) { // rough assumption
            pathArray = parsePathString(pathArray);
        }

        // if invalid string, return 'M 0 0'
        if (!pathArray || !pathArray.length) return [['M', 0, 0]];

        var res = [];
        var x = 0;
        var y = 0;
        var mx = 0;
        var my = 0;
        var start = 0;
        var pa0;

        var ii = pathArray.length;
        for (var i = start; i < ii; i++) {

            var r = [];
            res.push(r);

            var pa = pathArray[i];
            pa0 = pa[0];

            if (pa0 != pa0.toUpperCase()) {
                r[0] = pa0.toUpperCase();

                var jj;
                var j;
                switch (r[0]) {
                    case 'A':
                        r[1] = pa[1];
                        r[2] = pa[2];
                        r[3] = pa[3];
                        r[4] = pa[4];
                        r[5] = pa[5];
                        r[6] = +pa[6] + x;
                        r[7] = +pa[7] + y;
                        break;

                    case 'V':
                        r[1] = +pa[1] + y;
                        break;

                    case 'H':
                        r[1] = +pa[1] + x;
                        break;

                    case 'M':
                        mx = +pa[1] + x;
                        my = +pa[2] + y;

                        jj = pa.length;
                        for (j = 1; j < jj; j++) {
                            r[j] = +pa[j] + ((j % 2) ? x : y);
                        }
                        break;

                    default:
                        jj = pa.length;
                        for (j = 1; j < jj; j++) {
                            r[j] = +pa[j] + ((j % 2) ? x : y);
                        }
                        break;
                }
            } else {
                var kk = pa.length;
                for (var k = 0; k < kk; k++) {
                    r[k] = pa[k];
                }
            }

            switch (r[0]) {
                case 'Z':
                    x = +mx;
                    y = +my;
                    break;

                case 'H':
                    x = r[1];
                    break;

                case 'V':
                    y = r[1];
                    break;

                case 'M':
                    mx = r[r.length - 2];
                    my = r[r.length - 1];
                    x = r[r.length - 2];
                    y = r[r.length - 1];
                    break;

                default:
                    x = r[r.length - 2];
                    y = r[r.length - 1];
                    break;
            }
        }

        return res;
    }

    function normalize(path) {

        var p = pathToAbsolute(path);
        var attrs = { x: 0, y: 0, bx: 0, by: 0, X: 0, Y: 0, qx: null, qy: null };

        function processPath(path, d, pcom) {

            var nx, ny;

            if (!path) return ['C', d.x, d.y, d.x, d.y, d.x, d.y];

            if (!(path[0] in { T: 1, Q: 1 })) {
                d.qx = null;
                d.qy = null;
            }

            switch (path[0]) {
                case 'M':
                    d.X = path[1];
                    d.Y = path[2];
                    break;

                case 'A':
                    if (parseFloat(path[1]) === 0 || parseFloat(path[2]) === 0) {
                        // https://www.w3.org/TR/SVG/paths.html#ArcOutOfRangeParameters
                        // "If either rx or ry is 0, then this arc is treated as a
                        // straight line segment (a "lineto") joining the endpoints."
                        path = ['L', path[6], path[7]];
                    } else {
                        path = ['C'].concat(a2c.apply(0, [d.x, d.y].concat(path.slice(1))));
                    }
                    break;

                case 'S':
                    if (pcom === 'C' || pcom === 'S') { // In 'S' case we have to take into account, if the previous command is C/S.
                        nx = (d.x * 2) - d.bx;          // And reflect the previous
                        ny = (d.y * 2) - d.by;          // command's control point relative to the current point.
                    } else {                            // or some else or nothing
                        nx = d.x;
                        ny = d.y;
                    }
                    path = ['C', nx, ny].concat(path.slice(1));
                    break;

                case 'T':
                    if (pcom === 'Q' || pcom === 'T') { // In 'T' case we have to take into account, if the previous command is Q/T.
                        d.qx = (d.x * 2) - d.qx;        // And make a reflection similar
                        d.qy = (d.y * 2) - d.qy;        // to case 'S'.
                    } else {                            // or something else or nothing
                        d.qx = d.x;
                        d.qy = d.y;
                    }
                    path = ['C'].concat(q2c(d.x, d.y, d.qx, d.qy, path[1], path[2]));
                    break;

                case 'Q':
                    d.qx = path[1];
                    d.qy = path[2];
                    path = ['C'].concat(q2c(d.x, d.y, path[1], path[2], path[3], path[4]));
                    break;

                case 'H':
                    path = ['L'].concat(path[1], d.y);
                    break;

                case 'V':
                    path = ['L'].concat(d.x, path[1]);
                    break;

                case 'L':
                    break;

                case 'Z':
                    break;
            }

            return path;
        }

        function fixArc(pp, i) {

            if (pp[i].length > 7) {

                pp[i].shift();
                var pi = pp[i];

                while (pi.length) {
                    pcoms[i] = 'A'; // if created multiple 'C's, their original seg is saved
                    pp.splice(i++, 0, ['C'].concat(pi.splice(0, 6)));
                }

                pp.splice(i, 1);
                ii = p.length;
            }
        }

        var pcoms = []; // path commands of original path p
        var pfirst = ''; // temporary holder for original path command
        var pcom = ''; // holder for previous path command of original path

        var ii = p.length;
        for (var i = 0; i < ii; i++) {
            if (p[i]) pfirst = p[i][0]; // save current path command

            if (pfirst !== 'C') { // C is not saved yet, because it may be result of conversion
                pcoms[i] = pfirst; // Save current path command
                if (i > 0) pcom = pcoms[i - 1]; // Get previous path command pcom
            }

            p[i] = processPath(p[i], attrs, pcom); // Previous path command is inputted to processPath

            if (pcoms[i] !== 'A' && pfirst === 'C') pcoms[i] = 'C'; // 'A' is the only command
            // which may produce multiple 'C's
            // so we have to make sure that 'C' is also 'C' in original path

            fixArc(p, i); // fixArc adds also the right amount of 'A's to pcoms

            var seg = p[i];
            var seglen = seg.length;

            attrs.x = seg[seglen - 2];
            attrs.y = seg[seglen - 1];

            attrs.bx = parseFloat(seg[seglen - 4]) || attrs.x;
            attrs.by = parseFloat(seg[seglen - 3]) || attrs.y;
        }

        // make sure normalized path data string starts with an M segment
        if (!p[0][0] || p[0][0] !== 'M') {
            p.unshift(['M', 0, 0]);
        }

        return p;
    }

    return function(pathData) {
        return normalize(pathData).join(',').split(',').join(' ');
    };
})();

