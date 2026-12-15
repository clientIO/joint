'use strict';

QUnit.module('util', function(hooks) {

    QUnit.test('util.interpolate', function(assert) {

        var values = [0, .25, .5, .75, 1];

        var numberInterpolation = joint.util.interpolate.number(0, 100);
        var objectInterpolation = joint.util.interpolate.object({ x: 100, y: 200 }, { x: 200, y: 0 });
        var hexColorInterpolation = joint.util.interpolate.hexColor('#FFFFFF', '#00FF77');
        var unitInterpolation = joint.util.interpolate.unit('1em', '0.50em');

        var numberArray = _.map(values, numberInterpolation);
        var objectArray = _.map(values, objectInterpolation);
        var hexColorArray = _.map(values, hexColorInterpolation);
        var unitArray = _.map(values, unitInterpolation);

        assert.deepEqual(numberArray, [
            0, 25, 50, 75, 100
        ], 'Numbers interpolated.');

        assert.deepEqual(objectArray, [
            { x: 100, y: 200 }, { x: 125, y: 150 }, { x: 150, y: 100 }, { x: 175, y: 50 }, { x: 200,    y: 0 }
        ], 'Objects interpolated.');

        assert.deepEqual(hexColorArray, [
            '#ffffff', '#bfffdd', '#7fffbb', '#3fff99', '#00ff77'
        ], 'String hex colors interpolated.');

        assert.deepEqual(unitArray, [
            '1.00em', '0.88em', '0.75em', '0.63em', '0.50em'
        ], 'Numbers with units interpolated.');
    });

    QUnit.test('util.isPercentage', function(assert) {

        assert.equal(joint.util.isPercentage(undefined), false, 'undefined => false');
        assert.equal(joint.util.isPercentage(null), false, 'null => false');
        assert.equal(joint.util.isPercentage(true), false, 'true => false');
        assert.equal(joint.util.isPercentage(false), false, 'false => false');
        assert.equal(joint.util.isPercentage(0), false, '0 => false');
        assert.equal(joint.util.isPercentage(10), false, '10 => false');
        assert.equal(joint.util.isPercentage(''), false, '\'\' => false');
        assert.equal(joint.util.isPercentage('10'), false, '\'10\' => false');

        assert.equal(joint.util.isPercentage('%'), true, '\'%\' => true');
        assert.equal(joint.util.isPercentage('10%'), true, '\'10%\' => true');
        assert.equal(joint.util.isPercentage('-10%'), true, '\'-10%\' => true');
    });

    QUnit.module('util.uuid()', function(hooks) {

        const mathRandom = Math.random;

        hooks.afterEach(function() {
            Math.random = mathRandom;
        });

        QUnit.test('returns a version 4 UUID', function(assert) {
            const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
            const ids = Array.from({ length: 100 }, () => joint.util.uuid());
            assert.deepEqual(ids.filter((id) => !pattern.test(id)), [], 'all match the format');
            assert.equal(new Set(ids).size, ids.length, 'all differ');
        });

        QUnit.test('sets the version and the variant whatever the random digits', function(assert) {
            Math.random = () => 0;
            assert.equal(joint.util.uuid(), '00000000-0000-4000-8000-000000000000');
            Math.random = () => 0.999;
            assert.equal(joint.util.uuid(), 'ffffffff-ffff-4fff-bfff-ffffffffffff');
        });

        QUnit.test('uses a random number for every digit except the version', function(assert) {
            let count = 0;
            Math.random = () => ((count++ * 7 + 3) % 16) / 16;
            assert.equal(joint.util.uuid(), '3a18f6d4-b290-47e5-83a1-8f6d4b2907e5');
            assert.equal(count, 31);
        });
    });

    QUnit.test('util.format.number', function(assert) {

        var res = {
            '5.00': ['.2f', 5],
            '005': ['03d', 5],
            '05.02': ['05.2f', 5.02],
            '20.5%': ['.1%', .205],
            '****5****': ['*^9', '5'],
            '5********': ['*<9', '5'],
            '********5': ['*>9', '5'],
            '+3.14': ['+.f', 3.14],
            '3.14': ['.f', 3.14],
            '-3.14': ['+.f', -3.14],
            'a': ['x', 10],
            'A': ['X', 10],
            'C0': ['02X', 192],
            '1,234,567,890': [',', 1234567890]
        };

        _.each(res, function(input, output) {

            assert.equal(joint.util.format.number(input[0], input[1]), output, 'number(' + input[0] + ', ' + input[1] + ') = ' + output);
        });
    });

    QUnit.module('util.breakText', function(assert) {

        // tests can't compare exact results as they may vary in different browsers

        // This ensures that the tests will be more deterministic.
        // For example, some browsers might have a different default font size/family.
        var styles = {
            'font-size': '12px',
            'font-family': 'sans-serif'
        };

        var text = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';

        QUnit.test('sanity', function(assert) {

            assert.equal(joint.util.breakText('', { width: 100 }, styles), '', 'An empty text was correctly broken.');

            assert.equal(joint.util.breakText(text, { width: 0, height: 0 }, styles), '', 'A text was correctly broken when zero width and height provided.');

            assert.ok(_.includes(joint.util.breakText(text, { width: 100 }, styles), '\n'),
                'A text was broken when width A specified.');

            assert.ok(_.includes(joint.util.breakText(text, { width: 15 }, styles), '\n'), 'A text was broken when width B specified.');

            var brokenText = joint.util.breakText(text, { width: 100, height: 40 }, styles);

            assert.ok(_.includes(brokenText, 'Lorem') && !_.includes(brokenText, 'elit.'), 'A text was trimmed when width & height specified.');

            brokenText = joint.util.breakText(text, { width: 100, height: 50 }, _.extend({}, styles, { 'font-size': '18px' }));

            assert.ok(_.includes(brokenText, '\n') || !_.includes(brokenText, 'elit.'), 'A text was broken when style specified.');

            assert.throws(function() {
                joint.util.breakText(text, { width: 100, height: 50 }, _.extend({}, styles, { 'font-size': '18px' }), { svgDocument: 'not-svg' });
            }, /appendChild|undefined/, 'A custom svgDocument provided was recognized.');
        });

        function measureText(text, styles) {
            var vText = V('text').text(text).attr(styles || {});
            var svgDoc = V('svg').append(vText);
            document.body.appendChild(svgDoc.node);
            var bbox = vText.getBBox();
            svgDoc.remove();
            return bbox;
        }

        QUnit.test('maxLineCount', function(assert) {

            var WIDTH = 100;
            var t, r;

            t = text;
            r = joint.util.breakText(t, { width: WIDTH }, styles, { maxLineCount: 0 });
            assert.equal(r, '');

            t = text;
            r = joint.util.breakText(t, { width: WIDTH }, styles, { maxLineCount: 1 });
            assert.equal(r.split('\n').length, 1);

            t = text;
            r = joint.util.breakText(t, { width: WIDTH }, styles, { maxLineCount: 2 });
            assert.equal(r.split('\n').length, 2);

            t = 'test\n\n\n\n';
            r = joint.util.breakText(t, { width: WIDTH }, styles, { maxLineCount: 2 });
            assert.equal(r.split('\n').length, 2);
        });

        QUnit.test('separator', function(assert) {

            const WIDTH = 30;
            let t, r;

            t = 'ab';
            r = joint.util.breakText(t, { width: WIDTH }, styles, { separator: '' });
            assert.equal(r, 'ab');

            t = 'a b';
            r = joint.util.breakText(t, { width: WIDTH }, styles, { separator: '' });
            assert.equal(r, 'a b');

            t = 'abcdefgh';
            r = joint.util.breakText(t, { width: WIDTH }, styles, { separator: '' });
            assert.equal(r, 'abcd\nefgh');

            t = 'a*b';
            r = joint.util.breakText(t, { width: WIDTH }, styles, { separator: '*' });
            assert.equal(r, 'a*b');

            t = 'ab*cde*fgh';
            r = joint.util.breakText(t, { width: WIDTH }, styles, { separator: '*' });
            assert.equal(r, 'ab\ncde\nfgh');
        });

        QUnit.test('ellipsis', function(assert) {

            var WIDTH = 100;
            var HEIGHT = 20;
            var ELLIPSIS = '\u2026';
            var t, r;

            t = text;
            r = joint.util.breakText(t, { width: WIDTH, height: HEIGHT }, styles, { ellipsis: false });
            assert.equal(r.indexOf(ELLIPSIS), -1);
            assert.ok(measureText(r, styles).width < WIDTH);
            assert.ok(measureText(r, styles).height < HEIGHT);

            r = joint.util.breakText(t, { width: WIDTH, height: HEIGHT }, styles, { ellipsis: true });
            assert.notEqual(r.indexOf(ELLIPSIS), -1);
            assert.equal(r.indexOf(ELLIPSIS), r.length - ELLIPSIS.length);
            assert.ok(measureText(r, styles).width < WIDTH);
            assert.ok(measureText(r, styles).height < HEIGHT);

            var customEllipsis = 'CUSTOM';
            r = joint.util.breakText(t, { width: WIDTH, height: HEIGHT }, styles, { ellipsis: customEllipsis });
            assert.notEqual(r.indexOf(customEllipsis), -1);
            assert.ok(r.indexOf(customEllipsis), r.length - customEllipsis.length);
            assert.ok(measureText(r, styles).width < WIDTH);
            assert.ok(measureText(r, styles).height < HEIGHT);

            // '...' vs ' ...'
            [WIDTH, WIDTH - 3, WIDTH - 6, WIDTH - 9, WIDTH -12].forEach(function(w, i) {

                t = 'NoSpacesNoSpacesNoSpaces';
                r = joint.util.breakText(t, { width: w, height: HEIGHT }, styles, { ellipsis: true });
                assert.notOk(r[r.length - 1 - ELLIPSIS.length] === ' ');

                t = 'S P A C E S S P A C E S';
                r = joint.util.breakText(t, { width: w, height: HEIGHT }, styles, { ellipsis: true });
                assert.ok(r[r.length - 1 - ELLIPSIS.length] === ' ');
            });

            t = 'text\n\n\n\n\n';
            r = joint.util.breakText(t, { width: WIDTH, height: HEIGHT }, styles, { ellipsis: true });
            assert.notEqual(r.indexOf(ELLIPSIS), -1);
            assert.equal(r.indexOf(ELLIPSIS), r.length - ELLIPSIS.length);
            assert.ok(measureText(r, styles).width < WIDTH);
            assert.ok(measureText(r, styles).height < HEIGHT);
        });

        QUnit.test('hyphen', function(assert) {

            var WIDTH = 50;
            var t, t2, t3, t4, r;

            t = 'test-hyphen';
            t2 = 'asdfWETUIOPj[JF';
            t3 = 'as[dsdfgdfWETUfIOPj';
            t4 = 'WETUIOP[JF';

            r = joint.util.breakText(t, { width: 2 * WIDTH }, styles);
            assert.equal(r, 'test-hyphen');

            r = joint.util.breakText(t2, { width: 98 }, styles);
            assert.equal(r, 'asdfWETUIOPj[\nJF', 'Inserts new line character after "[" character.');

            r = joint.util.breakText(t3, { width: 110 }, styles);
            assert.equal(r, 'as[\ndsdfgdfWETUfIOPj', 'Inserts new line character after "[" character.');

            r = joint.util.breakText(t3, { width: 90 }, styles);
            assert.equal(r, 'as[\ndsdfgdfWETUfI\nOPj', 'Inserts two new line characters, one after "[" and one in second line when text is too long.');

            r = joint.util.breakText(t4, { width: 2 * WIDTH }, styles);
            assert.equal(r, 'WETUIOP[JF', 'Does not insert new line character when text fits in a single line.');

            r = joint.util.breakText(t, { width: WIDTH }, styles);
            assert.equal(r, 'test-\nhyphen');

            r = joint.util.breakText(t, { width: WIDTH }, styles, { hyphen: '-' });
            assert.equal(r, 'test-\nhyphen');

            r = joint.util.breakText(t, { width: WIDTH }, styles, { hyphen: 'h' });
            assert.equal(r, 'test-h\nyphen');

            r = joint.util.breakText(t, { width: WIDTH }, styles, { hyphen: /h/ });
            assert.equal(r, 'test-h\nyphen');
        });


        QUnit.test('new line', function(assert) {

            var WIDTH = 50;
            var r;

            r = joint.util.breakText('a\n', { width: 2 * WIDTH }, styles);
            assert.equal(r, 'a\n');

            r = joint.util.breakText('a\n\n', { width: WIDTH }, styles);
            assert.equal(r, 'a\n\n');

            r = joint.util.breakText('\na', { width: WIDTH }, styles);
            assert.equal(r, '\na');

            r = joint.util.breakText('\n\na', { width: WIDTH }, styles);
            assert.equal(r, '\n\na');

            r = joint.util.breakText('\na\n\nb\n\n', { width: WIDTH }, styles);
            assert.equal(r, '\na\n\nb\n\n');
        });

        QUnit.test('preserveSpaces', function(assert) {

            var WIDTH = 100;
            var r;

            r = joint.util.breakText(' ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, ' ');

            r = joint.util.breakText('  ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '  ');

            r = joint.util.breakText('                       ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r.replace(/\n/g, ' '), '                       ');

            r = joint.util.breakText(' a', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, ' a');

            r = joint.util.breakText('  a', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '  a');

            r = joint.util.breakText('b ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'b ');

            r = joint.util.breakText('b  ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'b  ');

            r = joint.util.breakText('a b', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a b');

            r = joint.util.breakText('a  b', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a  b');

            r = joint.util.breakText('  a b  ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '  a b  ');

            r = joint.util.breakText('  a  b  ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '  a  b  ');

            r = joint.util.breakText('a\nb', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\nb', 'a\\nb');

            r = joint.util.breakText('a\n b', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\n b', 'a\\n_b');

            r = joint.util.breakText('a\n  b', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\n  b', 'a\\n__b');

            r = joint.util.breakText('b\n', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'b\n', 'b\\n');

            r = joint.util.breakText('b \n', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'b \n', 'b_\\n');

            r = joint.util.breakText('\na', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '\na', '\\na');

            r = joint.util.breakText(' \na', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, ' \na', '_\\na');

            r = joint.util.breakText('\n a', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '\n a', '\\n_a');

            r = joint.util.breakText('\n', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '\n', '\\n');

            r = joint.util.breakText('\n\n', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '\n\n', '\\n\\n');

            r = joint.util.breakText('\n\n\n', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, '\n\n\n', '\\n\\n\n');

            r = joint.util.breakText('a\nb\n', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\nb\n', 'a\\nb\\n');

            r = joint.util.breakText('a\n\nc', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\n\nc', 'a\\n\\nc');

            r = joint.util.breakText('a\nb\nc', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\nb\nc', 'a\\nb\\nc');

            r = joint.util.breakText('a\nb\nca\nb\nc', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r, 'a\nb\nca\nb\nc', 'a\\nb\\nca\\nb\\nc');

            r = joint.util.breakText('   preserve space   test  ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r.replace(/\n/g, ' '), '   preserve space   test  ');

            r = joint.util.breakText('   preserve\nspa   a  ', { width: WIDTH }, styles, { preserveSpaces: true });
            assert.equal(r.replace(/\n/g, ' '), '   preserve spa   a  ');

            r = joint.util.breakText('                 a', { width: 6 }, styles, { preserveSpaces: true });
            assert.equal(r, '');

            r = joint.util.breakText('\n                  a', { width: 6 }, styles, { preserveSpaces: true });
            assert.equal(r, '');

            r = joint.util.breakText(' a\nb\nc\nd\ne', { width: 20, height: 20 }, styles, { preserveSpaces: true });
            assert.equal(r, ' a');
        });

        QUnit.test('lineHeight measuring', function(assert) {

            const size = { width: 50, height: 50 };
            const text = 'This is very very very very very very very very very very very very very very very very very very very very very very long text';

            const emVal = 2;
            const correctLineHeightPerEm = 14;

            let r = joint.util.breakText(text, size, { ...styles, lineHeight: `${emVal}em` });
            assert.ok(r.split('\n').length * correctLineHeightPerEm * emVal <= size.height, 'lineHeight in em');

            const correctLineHeightInPx = 25;

            r = joint.util.breakText(text, size, { ...styles, lineHeight: correctLineHeightInPx });
            assert.ok(r.split('\n').length * correctLineHeightInPx <= size.height, 'lineHeight in px without unit');

            r = joint.util.breakText(text, size, { ...styles, lineHeight: `${correctLineHeightInPx}px` });
            assert.ok(r.split('\n').length * correctLineHeightInPx <= size.height, 'lineHeight in px');
        });

        QUnit.test('NO_SPACE characters are not present in the result', function(assert) {
            const NO_SPACE = 0;
            const text = 'aaaaaaaaaaaaaa/ddddd\nc';

            const size = { width: 100, height: 50 };
            const r = joint.util.breakText(text, size, { ...styles });

            assert.notOk(r.includes(NO_SPACE));
        });

        QUnit.test('takes in account international characters', function(assert) {
            const size = { width: 100 };

            const tests = [
                'אבגדהוזחטיכ-למנסעפצ-קרשת',
                'აბგდ-ევზთიკ-ლმნოპჟრსტუფქ-ღყშჩცძწ-ჭხჯჰ',
                'АБВГ-ДЕЁЖЗИЙКЛМ-НОПР-СТУФХЦ-ЧШЩЪЫ-ЬЭЮЯ',
                'ĚěĜĝ-ĞğĠġĢ-ģĤĥĦħĨĩĪīĬĭĮįİ',
                'ıĲĳĴ-ĵĶķĸĹĺ-ĻļĽľĿŀŁł',
                'ŨũŪū-ŬŭŮůŰű-ŲųŴŵŶŷŸŹźŻż',
                'ƐƑƒƓ-ƔƕƖƗƘƙ-ƚƛƜƝƞƟ',
                'ƠơƢƣ-ƤƥƦƧƨƩ-ƪƫƬƭƮƯ',
                'ưƱƲƳ-ƴƵƶƷƸ-ƹƺƻƼƽƾƿ',
                'ȀȁȂȃ-ȄȅȆȇȈ-ȉȊȋȌȍȎȏ',
                'ΑΒΓΔ-ΕΖΗΘΙΚ-ΛΜΝΞΟΠΡΣΤ-ΥΦΧΨΩ',
                'あい-うえおかきくけ-こさしすせそたちつてと-なにぬねのはひふへほまみむめもやゆよらりるれろわをんぁ-ぃぅぇぉっゃゅょゎ',
                'アイ-ウエオカキクケコサ-シスセソタチツテトナニヌネノハ-ヒフヘホマミムメモヤユヨラ-リルレロワヰヱヲンヴァィ-ゥェォッャュョー',
                '円山川-川口町村市区京大学乳水牛車自転車電車飛行機船航空宇宙駅道路-橋横断歩道交差点信号標-識地図国県市町村庁銀行郵便-局病院公園図書館博-物館美術館劇場映画館遊び場商店店舗-商品買物料理食事料理料理人調理食器鍋皿箸包丁'
            ];

            const results = [
                'אבגדהוזחטיכ-\nלמנסעפצ-קרשת',
                'აბგდ-\nევზთიკ-\nლმნოპჟრსტუფქ-\nღყშჩცძწ-ჭხჯჰ',
                'АБВГ-\nДЕЁЖЗИЙКЛМ-\nНОПР-\nСТУФХЦ-\nЧШЩЪЫ-ЬЭЮЯ',
                'ĚěĜĝ-\nĞğĠġĢ-\nģĤĥĦħĨĩĪīĬĭĮįİ',
                'ıĲĳĴ-\nĵĶķĸĹĺ-ĻļĽľĿŀŁł',
                'ŨũŪū-\nŬŭŮůŰű-\nŲųŴŵŶŷŸŹźŻż',
                'ƐƑƒƓ-\nƔƕƖƗƘƙ-ƚƛƜƝƞƟ',
                'ƠơƢƣ-\nƤƥƦƧƨƩ-ƪƫƬƭƮƯ',
                'ưƱƲƳ-\nƴƵƶƷƸ-ƹƺƻƼƽƾƿ',
                'ȀȁȂȃ-\nȄȅȆȇȈ-ȉȊȋȌȍȎȏ',
                'ΑΒΓΔ-\nΕΖΗΘΙΚ-\nΛΜΝΞΟΠΡΣΤ-\nΥΦΧΨΩ',
                'あい-\nうえおかきくけ-\nこさしすせそたち\nつてと-\nなにぬねのはひふ\nへほまみむめもや\nゆよらりるれろわ\nをんぁ-\nぃぅぇぉっゃゅょ\nゎ',
                'アイ-\nウエオカキクケコ\nサ-\nシスセソタチツテ\nトナニヌネノハ-\nヒフヘホマミムメ\nモヤユヨラ-\nリルレロワヰヱヲ\nンヴァィ-\nゥェォッャュョー',
                '円山川-\n川口町村市区京大\n学乳水牛車自転車\n電車飛行機船航空\n宇宙駅道路-\n橋横断歩道交差点\n信号標-\n識地図国県市町村\n庁銀行郵便-\n局病院公園図書館\n博-\n物館美術館劇場映\n画館遊び場商店店\n舗-\n商品買物料理食事\n料理料理人調理食\n器鍋皿箸包丁'
            ];

            tests.forEach((test) => {
                const r = joint.util.breakText(test, size, styles);
                assert.equal(r, results.shift());
            });
        });
    });

    QUnit.test('util.parseCssNumeric', function(assert) {

        assert.equal(joint.util.parseCssNumeric('auto'), null, 'no number to parse');

        assert.deepEqual(joint.util.parseCssNumeric(1.1), { value: 1.1, unit: '' });
        assert.deepEqual(joint.util.parseCssNumeric('1.1'), { value: 1.1, unit: '' });
        assert.deepEqual(joint.util.parseCssNumeric('1.1px'), { value: 1.1, unit: 'px' });

        assert.deepEqual(joint.util.parseCssNumeric(1.1, ''), { value: 1.1, unit: '' });
        assert.deepEqual(joint.util.parseCssNumeric('1.1', ''), { value: 1.1, unit: '' });
        assert.equal(joint.util.parseCssNumeric('1.1px', ''), null, '\'px\' found, expects no unit');

        assert.equal(joint.util.parseCssNumeric(1.1, 'px'), null, 'no unit found, expects \'px\'');
        assert.equal(joint.util.parseCssNumeric('1.1', 'px'), null, 'no unit found, expects \'px\'');
        assert.deepEqual(joint.util.parseCssNumeric('1.1px', 'px'), { value: 1.1, unit: 'px' });
        assert.equal(joint.util.parseCssNumeric('1.1em', 'px'), null, '\'em\' found, expects \'px\'');

        assert.equal(joint.util.parseCssNumeric(1.1, []), null, 'always return null');
        assert.equal(joint.util.parseCssNumeric('1.1', []), null, 'always return null');
        assert.equal(joint.util.parseCssNumeric('1.1px', []), null, 'always return null');

        assert.deepEqual(joint.util.parseCssNumeric(1.1, ['']), { value: 1.1, unit: '' });
        assert.deepEqual(joint.util.parseCssNumeric('1.1', ['']), { value: 1.1, unit: '' });
        assert.equal(joint.util.parseCssNumeric('1.1px', ['']), null, '\'px\' found, expects no unit');

        assert.equal(joint.util.parseCssNumeric(1.1, ['px']), null, 'no unit found, expects \'px\'');
        assert.equal(joint.util.parseCssNumeric('1.1', ['px']), null, 'no unit found, expects \'px\'');
        assert.deepEqual(joint.util.parseCssNumeric('1.1px', ['px']), { value: 1.1, unit: 'px' });
        assert.equal(joint.util.parseCssNumeric('1.1em', ['px']), null, '\'em\' found, expects \'px\'');

        assert.equal(joint.util.parseCssNumeric('1.1', ['px', 'em']), null, 'no unit found, expects \'px\' or \'em\'');
        assert.deepEqual(joint.util.parseCssNumeric('1.1px', ['px', 'em']), { value: 1.1, unit: 'px' });
        assert.deepEqual(joint.util.parseCssNumeric('1.1em', ['px', 'em']), { value: 1.1, unit: 'em' });

        assert.deepEqual(joint.util.parseCssNumeric('1.1', ['', 'px']), { value: 1.1, unit: '' });
        assert.deepEqual(joint.util.parseCssNumeric('1.1px', ['', 'px']), { value: 1.1, unit: 'px' });
        assert.equal(joint.util.parseCssNumeric('1.1em', ['', 'px']), null, '\'em\' found, expects no unit or \'px\'');
    });

    QUnit.test('util.getByPath()', function(assert) {

        var obj = {
            a: 1,
            b: {
                c: 2,
                d: 3
            },
            f: {},
            g: [],
            h: [null, 4, {
                i: { j: 6 }
            }],
            'a/b/c': { d: 'abcd' }
        };

        assert.deepEqual(joint.util.getByPath(obj, 'none'), undefined, 'non-existing property is undefined');
        assert.equal(joint.util.getByPath(obj, 'a'), 1, 'existing property is a number');
        assert.deepEqual(joint.util.getByPath(obj, 'b'), { c: 2, d: 3 }, 'existing property is an object');
        assert.equal(joint.util.getByPath(obj, 'b/c'), 2, 'nested property is a number');
        assert.deepEqual(joint.util.getByPath(obj, 'b/none'), undefined, 'non-existing nested property is undefined');
        assert.deepEqual(joint.util.getByPath(obj, 'f'), {}, 'property is an empty object');
        assert.deepEqual(joint.util.getByPath(obj, 'g'), [], 'property is an empty array');
        assert.deepEqual(joint.util.getByPath(obj, 'g/0'), undefined, 'first item of an empty array is undefined');
        assert.deepEqual(joint.util.getByPath(obj, 'h/0'), null, 'first item of an array is null');
        assert.deepEqual(joint.util.getByPath(obj, 'h/0/none'), undefined, 'nested property in null is undefined');
        assert.equal(joint.util.getByPath(obj, 'h/1'), 4, 'nth item of an array is number');
        assert.deepEqual(joint.util.getByPath(obj, 'h/1/none'), undefined, 'non-existing property of nth item of an array is undefined');
        assert.equal(joint.util.getByPath(obj, 'h/2/i/j'), 6, 'nested property of nth item of an array is number');
        assert.equal(joint.util.getByPath(obj, 'h.2.i.j', '.'), 6, 'same but this time with a custom delimiter');
        assert.equal(joint.util.getByPath(obj, ['h', '2', 'i', 'j']), 6, 'path as array');
        assert.equal(joint.util.getByPath(obj, ['a/b/c', 'd']), 'abcd', 'path as array, separator in name');
    });

    QUnit.module('util.setByPath()', function() {

        QUnit.test('sets a value at any given path', function(assert) {

            assert.deepEqual(joint.util.setByPath({}, 'property', 1), { property: 1 }, 'non-existing property in an obj set as a number');
            assert.deepEqual(joint.util.setByPath({ property: 2 }, 'property', 3), { property: 3 }, 'existing property in an obj set as a number');
            assert.deepEqual(joint.util.setByPath([], '0', 4), [4], 'add an item to an empty array');
            assert.deepEqual(joint.util.setByPath([5, 6], '1', 7), [5, 7], 'change an item in an array');
            assert.deepEqual(joint.util.setByPath({}, 'first/second/third', 8), { first: { second: { third: 8 }}}, 'populate an empty object with nested objects');
            assert.deepEqual(joint.util.setByPath({}, 'first.second.third', 9, '.'), { first: { second: { third: 9 }}}, 'same but this time with a custom delimiter');
            assert.deepEqual(joint.util.setByPath([null], '0/property', 10), [{ property: 10 }], 'replace null item with an object');
            assert.deepEqual(joint.util.setByPath({ array: [] }, 'array/1', 'index'), { array: [undefined, 'index'] }, 'define array');
            assert.deepEqual(joint.util.setByPath({ object: {}}, 'object/1', 'property'), { object: { '1': 'property' }}, 'define property');
        });

        [
            '__proto__/polluted',
            'constructor/prototype/polluted',
            [['__proto__'], 'polluted']
        ].forEach(function(path) {
            QUnit.test('setting "' + path + '" does not pollute prototype' , function(assert) {
                var obj = {};
                assert.notOk(obj.polluted);
                joint.util.setByPath({}, path, true, '/');
                assert.notOk(obj.polluted);
            });
        });
    });


    QUnit.module('util.unsetByPath', function(hooks) {

        QUnit.test('path defined as string', function(assert) {

            var obj = {
                a: 1,
                b: {
                    c: 2,
                    d: 3
                }
            };

            joint.util.unsetByPath(obj, 'b/c', '/');
            assert.deepEqual(obj, { a: 1, b: { d: 3 }}, 'A nested attribute was removed.');

            joint.util.unsetByPath(obj, 'b');
            assert.deepEqual(obj, { a: 1 }, 'A primitive attribute was removed.');

            joint.util.unsetByPath(obj, 'c/d');
            assert.deepEqual(obj, { a: 1 }, 'Attempt to delete non-existing attribute doesn\'t affect object.');

        });

        QUnit.test('path defined as array - remove from objects and arrays', function(assert) {

            var obj = {
                object: { 1: 'property', 2: 'property2', 3: 'property3' },
                array: ['a', 'b', 'c'],
                objectArray: [{ a: 'a_value', b: 'b_value' }, { c: 'c_value', d: 'd_value' }]
            };

            joint.util.unsetByPath(obj, ['object', 1]);
            assert.deepEqual(obj.object, { 2: 'property2', 3: 'property3' });

            joint.util.unsetByPath(obj, ['object', 2]);
            assert.deepEqual(obj.object, { 3: 'property3' });

            joint.util.unsetByPath(obj, ['array', 1]);
            assert.deepEqual(obj.array, ['a', undefined, 'c']);

            joint.util.unsetByPath(obj, ['array', 2]);
            assert.deepEqual(obj.array, ['a', undefined, undefined]);

            joint.util.unsetByPath(obj, ['objectArray', 1, 'c']);
            assert.deepEqual(obj.objectArray, [{ a: 'a_value', b: 'b_value' }, { d: 'd_value' }]);

            joint.util.unsetByPath(obj, ['objectArray', '1', 'd']);
            assert.deepEqual(obj.objectArray, [{ a: 'a_value', b: 'b_value' }, {}]);
        });

        QUnit.test('path defined as array', function(assert) {

            var obj = {
                a: 1,
                b: {
                    c: 2,
                    d: 3
                }
            };

            joint.util.unsetByPath(obj, ['b', 'c'], '/');
            assert.deepEqual(obj, { a: 1, b: { d: 3 }}, 'A nested attribute was removed.');

            joint.util.unsetByPath(obj, ['b']);
            assert.deepEqual(obj, { a: 1 }, 'A primitive attribute was removed.');

            joint.util.unsetByPath(obj, ['c', 'd']);
            assert.deepEqual(obj, { a: 1 }, 'Attempt to delete non-existing attribute doesn\'t affect object.');
        });

        ['__proto__/toString', 'constructor/prototype/toString'].forEach(function(path) {
            QUnit.test('unsetting "' + path + '" does not modify prototype' , function(assert) {
                var obj = {};
                assert.equal(typeof obj.toString, 'function');
                joint.util.unsetByPath({}, path, '/');
                assert.equal(typeof obj.toString, 'function');
            });
        });
    });

    QUnit.test('util.normalizeSides()', function(assert) {

        assert.deepEqual(joint.util.normalizeSides(undefined), { top: 0, right: 0, bottom: 0, left: 0 },
            'Undefined becomes 0');

        assert.deepEqual(joint.util.normalizeSides(null), { top: 0, right: 0, bottom: 0, left: 0 },
            'Null becomes 0');

        assert.deepEqual(joint.util.normalizeSides(''), { top: 0, right: 0, bottom: 0, left: 0 },
            'Empty string becomes 0');

        assert.deepEqual(joint.util.normalizeSides('a'), { top: 0, right: 0, bottom: 0, left: 0 },
            'String becomes 0');

        assert.deepEqual(joint.util.normalizeSides('5'), { top: 5, right: 5, bottom: 5, left: 5 },
            'String number becomes number');

        assert.deepEqual(joint.util.normalizeSides('Infinity'), { top: 0, right: 0, bottom: 0, left: 0 },
            'Infinity becomes 0');

        assert.deepEqual(joint.util.normalizeSides('NaN'), { top: 0, right: 0, bottom: 0, left: 0 },
            'NaN becomes 0');

        assert.deepEqual(joint.util.normalizeSides(Infinity), { top: 0, right: 0, bottom: 0, left: 0 },
            'Infinity becomes 0');

        assert.deepEqual(joint.util.normalizeSides(NaN), { top: 0, right: 0, bottom: 0, left: 0 },
            'NaN becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: undefined }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific undefined becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: null }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific null becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: '' }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific empty string becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: 'a' }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific string becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: '5' }), { top: 0, right: 0, bottom: 0, left: 5 },
            'Specific string number becomes number');

        assert.deepEqual(joint.util.normalizeSides({ left: 'Infinity' }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific string Infinity becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: 'NaN' }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific string NaN becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: Infinity }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific Infinity becomes 0');

        assert.deepEqual(joint.util.normalizeSides({ left: NaN }), { top: 0, right: 0, bottom: 0, left: 0 },
            'Specific NaN becomes 0');

        assert.deepEqual(joint.util.normalizeSides(), { top: 0, right: 0, bottom: 0, left: 0 },
            'Returns sides defaulted to 0 if called without an argument.');

        assert.deepEqual(joint.util.normalizeSides(5), { top: 5, right: 5, bottom: 5, left: 5 },
            'Returns sides equaled to a number if called with this number as an argument.');

        assert.deepEqual(joint.util.normalizeSides({ horizontal: 5 }), { top: 0, right: 5, bottom: 0, left: 5 },
            'If called with an object, horizontal sides are applied to right and left and the rest is defaulted to 0.');

        assert.deepEqual(joint.util.normalizeSides({ left: 5 }), { top: 0, right: 0, bottom: 0, left: 5 },
            'If called with an object, the existing sides are copied from the object and the rest is defaulted to 0.');

        assert.deepEqual(joint.util.normalizeSides({ horizontal: 10, left: 5 }), { top: 0, right: 10, bottom: 0, left: 5 },
            'If called with an object, horizontal sides are overriden by more specific sides from the object and the rest is defaulted to 0.');

        assert.deepEqual(joint.util.normalizeSides({ horizontal: 5, left: 0 }), { top: 0, right: 5, bottom: 0, left: 0 },
            'If called with an object, horizontal sides are overriden by more specific sides from the object and the rest is defaulted to 0.');
    });

    QUnit.module('util.normalizeEvent()', function() {

        QUnit.test('correspondingUseElement', function(assert) {
            var useElement = V('use').node;
            var event = new $.Event('mouseover', { target: { correspondingUseElement: useElement }});
            assert.equal(joint.util.normalizeEvent(event).target, useElement);
        });

    });

    QUnit.module('util.containsEventTarget()', function(hooks) {

        let hostEl;
        let innerEl;
        let siblingEl;

        hooks.beforeEach(function() {
            hostEl = document.createElement('div');
            document.getElementById('qunit-fixture').appendChild(hostEl);
            const shadowRoot = hostEl.attachShadow({ mode: 'open' });
            innerEl = document.createElement('div');
            const childEl = document.createElement('span');
            innerEl.appendChild(childEl);
            siblingEl = document.createElement('div');
            shadowRoot.append(innerEl, siblingEl);
        });

        hooks.afterEach(function() {
            hostEl.remove();
        });

        function dispatchFromChild(listener) {
            document.addEventListener('mousedown', listener);
            innerEl.firstChild.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
            document.removeEventListener('mousedown', listener);
        }

        QUnit.test('native event inside a shadow root', function(assert) {
            const results = [];
            dispatchFromChild((evt) => {
                results.push(
                    joint.util.containsEventTarget(innerEl, evt),
                    joint.util.containsEventTarget(siblingEl, evt),
                    joint.util.containsEventTarget(hostEl, evt)
                );
            });
            assert.deepEqual(results, [true, false, true]);
        });

        QUnit.test('mvc event inside a shadow root', function(assert) {
            const results = [];
            dispatchFromChild((nativeEvt) => {
                const evt = new $.Event(nativeEvt);
                results.push(
                    joint.util.containsEventTarget(innerEl, evt),
                    joint.util.containsEventTarget(siblingEl, evt)
                );
            });
            assert.deepEqual(results, [true, false]);
        });

        QUnit.test('event without composedPath()', function(assert) {
            const evt = { target: innerEl.firstChild };
            assert.ok(joint.util.containsEventTarget(innerEl, evt));
            assert.notOk(joint.util.containsEventTarget(siblingEl, evt));
        });

        QUnit.test('event checked after its dispatch', function(assert) {
            const lightEl = document.createElement('div');
            const childEl = document.createElement('span');
            lightEl.appendChild(childEl);
            document.getElementById('qunit-fixture').appendChild(lightEl);
            const evt = new MouseEvent('mousedown', { bubbles: true });
            childEl.dispatchEvent(evt);

            assert.deepEqual(evt.composedPath(), [], 'the path is empty after dispatch');
            assert.ok(joint.util.containsEventTarget(lightEl, evt));
            assert.notOk(joint.util.containsEventTarget(siblingEl, evt));

            lightEl.remove();
        });

        QUnit.test('target removed during dispatch', function(assert) {
            const lightEl = document.createElement('div');
            const childEl = document.createElement('span');
            lightEl.appendChild(childEl);
            document.getElementById('qunit-fixture').appendChild(lightEl);
            const results = [];
            lightEl.addEventListener('mousedown', () => childEl.remove());
            const listener = (evt) => results.push(joint.util.containsEventTarget(lightEl, evt));
            document.addEventListener('mousedown', listener);
            childEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            document.removeEventListener('mousedown', listener);

            assert.deepEqual(results, [true]);

            lightEl.remove();
        });
    });

    QUnit.test('util.merge', function(assert) {

        var types = joint.util.merge({ a: [99] }, { a: { b: 1 }});
        assert.deepEqual(types, { a: { b: 1 }}, 'array is not merged with object');


        var custom = joint.util.merge({ a: [99] }, { a: { b: 1 }}, function(a) {
            return 'x';
        });
        assert.deepEqual(custom, { a: 'x' });
    });

    QUnit.test('joint.setTheme()', function(assert) {

        assert.ok(typeof joint.setTheme === 'function', 'should be a function');

        var theme = 'set-global-theme-test';
        var view1 = new joint.mvc.View();
        var view2 = new joint.mvc.View();

        joint.setTheme(theme);

        assert.ok(view1.theme === theme && view2.theme === theme, 'should set the theme for all views');
        assert.equal(joint.mvc.View.prototype.defaultTheme, theme, 'should update the default theme on the view prototype');

        var view3 = new joint.mvc.View();

        assert.equal(view3.theme, theme, 'newly created views should use the updated theme');

        var localTheme = 'local-theme';

        joint.mvc.View.extend({
            options: {
                theme: localTheme
            }
        });

        var view4 = new joint.mvc.View({
            theme: localTheme
        });

        joint.setTheme(theme);

        assert.ok(view4.theme === localTheme, 'by default, should not override local theme settings');

        joint.setTheme(theme, { override: true });

        assert.ok(view4.theme === theme, 'when "override" set to true, should override local theme settings');
    });

    QUnit.module('template(html)', function(hooks) {

        QUnit.test('should be a function', function(assert) {

            assert.equal(typeof joint.util.template, 'function');
        });

        QUnit.test('should correctly render the sample HTML templates', function(assert) {

            var samples = [
                {
                    html: '<p>No embedded data in this template.</p>',
                    data: {},
                    expectedOutput: '<p>No embedded data in this template.</p>'
                },
                {
                    html: '<p>no data!</p>',
                    data: null,
                    expectedOutput: '<p>no data!</p>'
                },
                {
                    html: [
                        '<p>Some simple text with a value: <%= someValue %></p>',
                        '<p>Another line with another value: <%= anotherValue %></p>'
                    ].join(''),
                    data: {
                        someValue: 12345,
                        anotherValue: 678
                    },
                    expectedOutput: [
                        '<p>Some simple text with a value: 12345</p>',
                        '<p>Another line with another value: 678</p>'
                    ].join('')
                },
                {
                    html: '<p>With a complex data attribute <%= some.value %></p>',
                    data: {
                        some: {
                            value: 123
                        }
                    },
                    expectedOutput: '<p>With a complex data attribute 123</p>'
                },
                {
                    html: '<p>With a more <%= some.value.text %> data attribute</p>',
                    data: {
                        some: {
                            value: {
                                text: 'complex'
                            }
                        }
                    },
                    expectedOutput: '<p>With a more complex data attribute</p>'
                },
                {
                    html: '<p>Alternative syntax #${num}</p>',
                    data: {
                        num: 1
                    },
                    expectedOutput: '<p>Alternative syntax #1</p>'
                },
                {
                    html: '<p>Alternative syntax #${ num }</p>',
                    data: {
                        num: 2
                    },
                    expectedOutput: '<p>Alternative syntax #2</p>'
                },
                {
                    html: '<p>Alternative syntax #{{num}}</p>',
                    data: {
                        num: 3
                    },
                    expectedOutput: '<p>Alternative syntax #3</p>'
                }
            ];

            _.each(samples, function(sample) {

                var template = joint.util.template(sample.html);
                var actualOutput = template(sample.data);

                assert.equal(actualOutput, sample.expectedOutput, 'should return expected output');
            });
        });
    });

    QUnit.module('addClassNamePrefix', function(hooks) {

        QUnit.test('should be a function', function(assert) {

            assert.equal(typeof joint.util.addClassNamePrefix, 'function');
        });

        QUnit.test('falsey value provided', function(assert) {

            assert.equal(joint.util.addClassNamePrefix(null), null);
            assert.equal(joint.util.addClassNamePrefix(undefined), undefined);
            assert.equal(joint.util.addClassNamePrefix(0), 0);
            assert.equal(joint.util.addClassNamePrefix(''), '');
            assert.ok(_.isNaN(joint.util.addClassNamePrefix(NaN)));
        });

        QUnit.test('non-string value provided', function(assert) {

            assert.equal(joint.util.addClassNamePrefix(1), joint.config.classNamePrefix + '1');
        });

        QUnit.test('one class name', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('some-class'), joint.config.classNamePrefix + 'some-class');
        });

        QUnit.test('multiple class names', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('some-class some-other-class'), joint.config.classNamePrefix + 'some-class ' + joint.config.classNamePrefix + 'some-other-class');
        });

        QUnit.test('custom prefix provided', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('some-class', 'custom-'), 'custom-some-class');
        });

        QUnit.test('multiple class names with custom prefix', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('a b', 'x-'), 'x-a x-b');
        });

        QUnit.test('empty string prefix is a no-op', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('some-class', ''), 'some-class');
        });

        QUnit.test('null prefix is a no-op', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('some-class', null), 'some-class');
        });

        QUnit.test('idempotent with custom prefix', function(assert) {

            assert.equal(joint.util.addClassNamePrefix('custom-some-class', 'custom-'), 'custom-some-class');
        });
    });

    QUnit.module('removeClassNamePrefix', function(hooks) {

        QUnit.test('should be a function', function(assert) {

            assert.equal(typeof joint.util.removeClassNamePrefix, 'function');
        });

        QUnit.test('falsey value provided', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix(null), null);
            assert.equal(joint.util.removeClassNamePrefix(undefined), undefined);
            assert.equal(joint.util.removeClassNamePrefix(0), 0);
            assert.equal(joint.util.removeClassNamePrefix(''), '');
            assert.ok(_.isNaN(joint.util.removeClassNamePrefix(NaN)));
        });

        QUnit.test('non-string value provided', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix(1), '1');
        });

        QUnit.test('one prefixed class name', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix(joint.config.classNamePrefix + 'some-class'), 'some-class');
        });

        QUnit.test('multiple prefixed class names', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix(joint.config.classNamePrefix + 'some-class ' + joint.config.classNamePrefix + 'some-other-class'), 'some-class some-other-class');
        });

        QUnit.test('mix of prefixed and non-prefixed class names', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix(joint.config.classNamePrefix + 'some-class without-prefix'), 'some-class without-prefix');
        });

        QUnit.test('custom prefix provided', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix('custom-some-class', 'custom-'), 'some-class');
        });

        QUnit.test('multiple prefixed class names with custom prefix', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix('x-a x-b', 'x-'), 'a b');
        });

        QUnit.test('empty string prefix is a no-op', function(assert) {

            var input = joint.config.classNamePrefix + 'some-class';
            assert.equal(joint.util.removeClassNamePrefix(input, ''), input);
        });

        QUnit.test('null prefix is a no-op', function(assert) {

            var input = joint.config.classNamePrefix + 'some-class';
            assert.equal(joint.util.removeClassNamePrefix(input, null), input);
        });

        QUnit.test('custom prefix ignores joint- prefixed names', function(assert) {

            assert.equal(joint.util.removeClassNamePrefix(joint.config.classNamePrefix + 'some-class', 'custom-'), joint.config.classNamePrefix + 'some-class');
        });
    });

    QUnit.module('wrapWith', function(hooks) {

        QUnit.test('wraps object\'s methods with wrapper function', function(assert) {

            var someObject = {

                someFunction: function() {
                    // no-op.
                },

                someOtherFunction: function() {
                    // no-op.
                },

                yetAnotherFunction: function() {
                    // no-op.
                }
            };

            var methods = ['someFunction', 'someOtherFunction'];

            var innerWrapper = function() {
                // no-op
            };

            var wrapper = function() {

                return innerWrapper;
            };

            joint.util.wrapWith(someObject, methods, wrapper);

            _.each(someObject, function(fn, method) {

                if (_.includes(methods, method)) {
                    // no-op.
                    assert.equal(someObject[method], innerWrapper);
                } else {
                    // no-op
                    assert.equal(someObject[method], fn);
                }
            });
        });

        QUnit.test('can specify wrapper method by name', function(assert) {

            var someObject = {

                someFunction: function() {
                    // no-op.
                }
            };

            var methods = ['someFunction'];
            var wrapper = 'someWrapper';
            var innerWrapper = function() { /* no-op */ };

            joint.util.wrappers[wrapper] = function() {

                return innerWrapper;
            };

            joint.util.wrapWith(someObject, methods, wrapper);

            _.each(someObject, function(fn, method) {

                if (_.includes(methods, method)) {
                    // no-op.
                    assert.equal(someObject[method], innerWrapper);
                } else {
                    // no-op
                    assert.equal(someObject[method], fn);
                }
            });

            // Clean up.
            delete joint.util.wrappers[wrapper];
        });
    });

    QUnit.module('wrappers', function(hooks) {

        QUnit.module('cells', function(hooks) {

            var expected;

            hooks.beforeEach(function() {

                expected = {
                    cells: [
                        new joint.dia.Cell,
                        new joint.dia.Cell,
                        new joint.dia.Cell
                    ],
                    opt: {
                        someOption: 'testing',
                        anotherOption: 50
                    }
                };
            });

            QUnit.test('fn([cell, cell, cell], opt)', function(assert) {

                var fn = joint.util.wrappers.cells(function(cells, opt) {
                    assert.ok(_.isArray(cells), 'cells is an array');
                    assert.ok(_.isEqual(cells, expected.cells), 'cells is as expected');
                    assert.ok(_.isObject(opt), 'opt is an object');
                    assert.ok(_.isEqual(opt, expected.opt), 'opt is as expected');
                });

                fn(expected.cells, expected.opt);
            });

            QUnit.test('fn([cell, cell, cell])', function(assert) {

                var fn = joint.util.wrappers.cells(function(cells, opt) {
                    assert.ok(_.isArray(cells), 'cells is an array');
                    assert.ok(_.isEqual(cells, expected.cells), 'cells is as expected');
                    assert.ok(_.isObject(opt), 'opt is an object');
                    assert.ok(_.isEqual(opt, {}), 'opt is an empty object');
                });

                fn(expected.cells);
            });

            QUnit.test('fn(cell, cell, cell)', function(assert) {

                var fn = joint.util.wrappers.cells(function(cells, opt) {
                    assert.ok(_.isArray(cells), 'cells is an array');
                    assert.ok(_.isEqual(cells, expected.cells), 'cells is as expected');
                    assert.ok(_.isObject(opt), 'opt is an object');
                    assert.ok(_.isEqual(opt, {}), 'opt is an empty object');
                });

                fn.apply(undefined, expected.cells);
            });

            QUnit.test('fn(cell, cell, cell, opt)', function(assert) {

                var fn = joint.util.wrappers.cells(function(cells, opt) {
                    assert.ok(_.isArray(cells), 'cells is an array');
                    assert.ok(_.isEqual(cells, expected.cells), 'cells is as expected');
                    assert.ok(_.isObject(opt), 'opt is an object');
                    assert.ok(_.isEqual(opt, expected.opt), 'opt is as expected');
                });

                fn.apply(undefined, [].concat(expected.cells, [expected.opt]));
            });

            QUnit.test('fn(cell)', function(assert) {

                var cell = _.first(expected.cells);

                var fn = joint.util.wrappers.cells(function(cells, opt) {
                    assert.ok(_.isArray(cells), 'cells is an array');
                    assert.ok(_.isEqual(cells, [cell]), 'cells is as expected');
                    assert.ok(_.isObject(opt), 'opt is an object');
                    assert.ok(_.isEqual(opt, {}), 'opt is an empty object');
                });

                fn(cell);
            });
        });
    });

    QUnit.module('getElementBBox', function(hooks) {

        QUnit.module('html', function(hooks) {

            var $htmlElement;
            hooks.beforeEach(function() {
                $htmlElement = $('<div/>').css({
                    position: 'absolute',
                    top: '10px',
                    left: '20px',
                    width: '50px',
                    height: '60px'
                });

                $htmlElement.appendTo(document.body);
            });

            hooks.afterEach(function() {
                $htmlElement.remove();
            });

            QUnit.test('html element', function(assert) {

                var bBox = joint.util.getElementBBox($htmlElement[0]);

                assert.equal(bBox.x, 20);
                assert.equal(bBox.y, 10);
                assert.equal(bBox.width, 50);
                assert.equal(bBox.height, 60);
            });

            QUnit.test('possible input argument types', function(assert) {

                assert.ok(joint.util.getElementBBox('html'));
                assert.ok(joint.util.getElementBBox($htmlElement));
                assert.ok(joint.util.getElementBBox($htmlElement[0]));

                assert.throws(function() {
                    joint.util.getElementBBox('xxx');
                });

                assert.throws(function() {
                    joint.util.getElementBBox();
                });
            });
        });

        QUnit.module('svg', function(hooks) {

            hooks.beforeEach(function() {
                this.svgDoc = V(V.createSvgDocument()).attr('style', 'position:absolute;top:50px;left:60px');
                V($('body')[0]).append(this.svgDoc);
            });

            hooks.afterEach(function() {
                this.svgDoc.remove();
            });

            QUnit.test('simple element', function(assert) {

                var svgElement = V('<rect width="70" height="80"/>');
                this.svgDoc.append(svgElement);

                var bBox = joint.util.getElementBBox(svgElement.node);

                assert.equal(bBox.x, 60);
                assert.equal(bBox.y, 50);
                assert.equal(bBox.width, 70);
                assert.equal(bBox.height, 80);
            });

            QUnit.test('with position, with stroke', function(assert) {

                // firefox measures differently - includes the stroke as well.
                // joint.util.getElementBBox should return consistent values across all browsers.
                var svgElement = V('<rect width="70" height="80" x="50" y="50" stroke-width="10" stroke="red"/>');
                this.svgDoc.append(svgElement);

                var bBox = joint.util.getElementBBox(svgElement.node);

                assert.equal(bBox.x, 60 + 50);
                assert.equal(bBox.y, 50 + 50);
                assert.equal(bBox.width, 70);
                assert.equal(bBox.height, 80);
            });
        });
    });

    QUnit.module('parseDOMJSON', function(hooks) {

        var util = joint.util;

        QUnit.test('sanity', function(assert) {
            var res = util.parseDOMJSON([{ tagName: 'rect' }], V.namespace.xmls);
            assert.ok(res.fragment instanceof DocumentFragment);
            assert.equal(Object(res.selectors), res.selectors);
        });

        QUnit.module('tagName', function() {

            QUnit.test('required', function(assert) {
                assert.throws(function() {
                    util.parseDOMJSON([{ /* tagName missing */ }]);
                });
            });

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'rect' }], V.namespace.xmls);
                var node = res.fragment.firstChild;
                assert.ok(node instanceof SVGRectElement);
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'div' }], V.namespace.xhtml);
                var node = res.fragment.firstChild;
                assert.ok(node instanceof HTMLDivElement);
            });
        });

        QUnit.module('attributes', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{
                    tagName: 'rect',
                    attributes: { 'fill': 'red', 'xlink:href': '#test' }
                }]);
                var node = res.fragment.firstChild;
                assert.equal(node.attributes.getNamedItem('fill').value, 'red');
                assert.equal(node.attributes.getNamedItemNS(V.namespace.xlink, 'href').value, '#test');
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{
                    tagName: 'div',
                    attributes: { 'title': 'test' }
                }], V.namespace.xhtml);
                var node = res.fragment.firstChild;
                assert.equal(node.attributes.getNamedItem('title').value, 'test');
            });
        });

        QUnit.module('style', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{
                    tagName: 'rect',
                    style: { 'fill': 'red' }
                }]);
                var node = res.fragment.firstChild;
                assert.ok(/fill:/.test(node.attributes.getNamedItem('style').value));
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{
                    tagName: 'div',
                    style: { 'color': 'red' }
                }], V.namespace.xhtml);
                var node = res.fragment.firstChild;
                assert.ok(/color:/.test(node.attributes.getNamedItem('style').value));
            });
        });

        QUnit.module('className', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'rect', className: 'test' }]);
                var node = res.fragment.firstChild;
                assert.equal(node.className.baseVal, 'test');
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'div', className: 'test' }], V.namespace.xhtml);
                var node = res.fragment.firstChild;
                assert.equal(node.className, 'test');
            });
        });

        QUnit.module('textContent', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'text', textContent: 'test' }]);
                var node = res.fragment.firstChild;
                assert.equal(node.textContent, 'test');
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'div', textContent: 'test' }], V.namespace.xhtml);
                var node = res.fragment.firstChild;
                assert.equal(node.textContent, 'test');
            });
        });

        QUnit.module('selector', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([
                    { tagName: 'rect', selector: 'test1' },
                    { tagName: 'circle', selector: 'test2' }
                ]);
                assert.ok(res.selectors.test1 instanceof SVGRectElement);
                assert.ok(res.selectors.test2 instanceof SVGCircleElement);
                assert.equal(res.selectors.test1.getAttribute('joint-selector'), 'test1');
                assert.equal(res.selectors.test2.getAttribute('joint-selector'), 'test2');
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([
                    { tagName: 'div', selector: 'test1' },
                    { tagName: 'img', selector: 'test2' },
                ], V.namespace.xhtml);
                assert.ok(res.selectors.test1 instanceof HTMLDivElement);
                assert.ok(res.selectors.test2 instanceof HTMLImageElement);
                assert.equal(res.selectors.test1.getAttribute('joint-selector'), 'test1');
                assert.equal(res.selectors.test2.getAttribute('joint-selector'), 'test2');
            });

            QUnit.test('uniqueness', function(assert) {
                assert.throws(function() {
                    util.parseDOMJSON([
                        { tagName: 'rect', selector: 'test' },
                        { tagName: 'circle', selector: 'test' },
                    ]);
                });
            });
        });

        QUnit.module('groupSelector', function() {

            QUnit.test('svg - string', function(assert) {
                var res = util.parseDOMJSON([
                    { tagName: 'rect', groupSelector: 'test' },
                    { tagName: 'circle' },
                    { tagName: 'ellipse', groupSelector: 'test' }
                ]);
                assert.deepEqual(Object.keys(res.groupSelectors), ['test']);
                assert.equal(res.groupSelectors.test.length, 2);
                assert.ok(res.groupSelectors.test[0] instanceof SVGRectElement);
                assert.ok(res.groupSelectors.test[1] instanceof SVGEllipseElement);
            });

            QUnit.test('html - string', function(assert) {
                var res = util.parseDOMJSON([
                    { tagName: 'div', groupSelector: 'test' },
                    { tagName: 'img' },
                    { tagName: 'p', groupSelector: 'test' },
                ], V.namespace.xhtml);
                assert.deepEqual(Object.keys(res.groupSelectors), ['test']);
                assert.equal(res.groupSelectors.test.length, 2);
                assert.ok(res.groupSelectors.test[0] instanceof HTMLDivElement);
                assert.ok(res.groupSelectors.test[1] instanceof HTMLParagraphElement);
            });

            QUnit.test('svg - array', function(assert) {
                var res = util.parseDOMJSON([
                    { tagName: 'rect', groupSelector: ['test0', 'test1'] },
                    { tagName: 'circle', groupSelector: ['test1', 'test2'] },
                    { tagName: 'ellipse', groupSelector: ['test0', 'test2'] }
                ]);
                assert.deepEqual(Object.keys(res.groupSelectors).sort(), ['test0', 'test1', 'test2']);
                assert.equal(res.groupSelectors.test0.length, 2);
                assert.equal(res.groupSelectors.test1.length, 2);
                assert.equal(res.groupSelectors.test2.length, 2);
                assert.ok(res.groupSelectors.test0[0] instanceof SVGRectElement);
                assert.ok(res.groupSelectors.test0[1] instanceof SVGEllipseElement);
                assert.ok(res.groupSelectors.test1[0] instanceof SVGRectElement);
                assert.ok(res.groupSelectors.test1[1] instanceof SVGCircleElement);
                assert.ok(res.groupSelectors.test2[0] instanceof SVGCircleElement);
                assert.ok(res.groupSelectors.test2[1] instanceof SVGEllipseElement);
            });

            QUnit.test('html - array', function(assert) {
                var res = util.parseDOMJSON([
                    { tagName: 'div', groupSelector: ['test0', 'test1'] },
                    { tagName: 'img', groupSelector: ['test1', 'test2'] },
                    { tagName: 'p', groupSelector: ['test0', 'test2'] },
                ], V.namespace.xhtml);
                assert.deepEqual(Object.keys(res.groupSelectors).sort(), ['test0', 'test1', 'test2']);
                assert.equal(res.groupSelectors.test0.length, 2);
                assert.equal(res.groupSelectors.test1.length, 2);
                assert.equal(res.groupSelectors.test2.length, 2);
                assert.ok(res.groupSelectors.test0[0] instanceof HTMLDivElement);
                assert.ok(res.groupSelectors.test0[1] instanceof HTMLParagraphElement);
                assert.ok(res.groupSelectors.test1[0] instanceof HTMLDivElement);
                assert.ok(res.groupSelectors.test1[1] instanceof HTMLImageElement);
                assert.ok(res.groupSelectors.test2[0] instanceof HTMLImageElement);
                assert.ok(res.groupSelectors.test2[1] instanceof HTMLParagraphElement);
            });


        });

        QUnit.module('namespaceURI', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'rect', namespaceURI: V.namespace.svg }]);
                var node = res.fragment.firstChild;
                assert.ok(node instanceof SVGRectElement);
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{ tagName: 'div', namespaceURI: V.namespace.xhtml }]);
                var node = res.fragment.firstChild;
                assert.ok(node instanceof HTMLDivElement);
            });
        });

        QUnit.module('children', function() {

            QUnit.test('svg', function(assert) {
                var res = util.parseDOMJSON([{
                    tagName: 'g',
                    children: [{ tagName: 'rect' }, { tagName: 'circle' }]
                }]);
                var group = res.fragment.firstChild;
                assert.ok(group instanceof SVGGElement);
                assert.ok(group.firstChild instanceof SVGRectElement);
                assert.ok(group.lastChild instanceof SVGCircleElement);
            });

            QUnit.test('html', function(assert) {
                var res = util.parseDOMJSON([{
                    tagName: 'div',
                    children: [{ tagName: 'p' }, { tagName: 'img' }]
                }], V.namespace.xhtml);
                var div = res.fragment.firstChild;
                assert.ok(div instanceof HTMLDivElement);
                assert.ok(div.firstChild instanceof HTMLParagraphElement);
                assert.ok(div.lastChild instanceof HTMLImageElement);
            });
        });
    });

    QUnit.module('getNodeSelector', function() {

        QUnit.test('reads the selector given by parseDOMJSON', function(assert) {
            const res = joint.util.parseDOMJSON([
                { tagName: 'rect', selector: 'test1', groupSelector: 'group' },
                { tagName: 'circle', groupSelector: 'group' },
                { tagName: 'div', selector: 'test2', namespaceURI: V.namespace.xhtml }
            ]);
            assert.equal(joint.util.getNodeSelector(res.selectors.test1), 'test1');
            assert.equal(joint.util.getNodeSelector(res.selectors.test2), 'test2');
            // A node with group selectors only
            assert.equal(joint.util.getNodeSelector(res.groupSelectors.group[1]), null);
        });

        QUnit.test('no selector', function(assert) {
            assert.equal(joint.util.getNodeSelector(document.createElementNS(V.namespace.svg, 'rect')), null);
            assert.equal(joint.util.getNodeSelector(document.createTextNode('text')), null);
            assert.equal(joint.util.getNodeSelector(null), null);
            assert.equal(joint.util.getNodeSelector(undefined), null);
        });
    });

    QUnit.test('sanitizeHTML', function(assert) {

        assert.equal(joint.util.sanitizeHTML('<html><body><p>Hello</p></body></html>'), '<p>Hello</p>');
        assert.equal(joint.util.sanitizeHTML('<p>Hello</p><script>alert("Hacked");</script>'), '<p>Hello</p>');
        assert.equal(joint.util.sanitizeHTML('<p>Hello</p><img onload="alert(&quot;Hacked&quot;);">'), '<p>Hello</p><img>');
        assert.equal(joint.util.sanitizeHTML('<p>Hello</p><img src="javascript:alert(&quot;Hacked&quot;);">'), '<p>Hello</p><img>');
    });

    QUnit.test('getRectPoint', function(assert) {

        var x = 7;
        var y = 11;
        var width = 13;
        var height = 17;
        var rect = new g.Rect(x, y, width, height);
        var util = joint.util;

        assert.throws(function() {
            util.getRectPoint(rect);
        }, /Position required/);

        assert.throws(function() {
            util.getRectPoint(rect, 'unknown');
        }, /Unknown position: unknown/);

        assert.equal(util.getRectPoint(rect, 'center').toString(), '13.5@19.5');
        assert.equal(util.getRectPoint(rect, 'top').toString(), '13.5@11');
        assert.equal(util.getRectPoint(rect, 'left').toString(), '7@19.5');
        assert.equal(util.getRectPoint(rect, 'right').toString(), '20@19.5');
        assert.equal(util.getRectPoint(rect, 'bottom').toString(), '13.5@28');
        assert.equal(util.getRectPoint(rect, 'top-left').toString(), '7@11');
        assert.equal(util.getRectPoint(rect, 'top-right').toString(), '20@11');
        assert.equal(util.getRectPoint(rect, 'bottom-left').toString(), '7@28');
        assert.equal(util.getRectPoint(rect, 'bottom-right').toString(), '20@28');

        // Legacy keywords
        assert.equal(util.getRectPoint(rect, 'topLeft').toString(), '7@11');
        assert.equal(util.getRectPoint(rect, 'topRight').toString(), '20@11');
        assert.equal(util.getRectPoint(rect, 'bottomLeft').toString(), '7@28');
        assert.equal(util.getRectPoint(rect, 'bottomRight').toString(), '20@28');
        assert.equal(util.getRectPoint(rect, 'origin').toString(), '7@11');
        assert.equal(util.getRectPoint(rect, 'corner').toString(), '20@28');
        assert.equal(util.getRectPoint(rect, 'topMiddle').toString(), '13.5@11');
        assert.equal(util.getRectPoint(rect, 'leftMiddle').toString(), '7@19.5');
        assert.equal(util.getRectPoint(rect, 'rightMiddle').toString(), '20@19.5');
        assert.equal(util.getRectPoint(rect, 'bottomMiddle').toString(), '13.5@28');
    });

    QUnit.module('svgTaggedTemplate', function() {

        function testMarkup(assert, markup) {
            assert.equal(markup.length, 3);
            assert.equal(markup[0].namespaceURI, 'http://www.w3.org/2000/svg');
            assert.equal(markup[0].tagName, 'rect');
            assert.equal(markup[0].selector, 'selector1');
            assert.strictEqual(markup[0].className, undefined);
            assert.equal(markup[1].groupSelector[0], 'group-selector1');
            assert.equal(markup[1].groupSelector[1], 'group-selector2');
            assert.equal(markup[1].className, 'circle');
            assert.equal(markup[2].children.length, 3);
            assert.equal(markup[2].children[0].style['pointer-events'], 'auto');
            assert.equal(markup[2].children[1].attributes['stroke'], 'red');
            assert.equal(markup[2].children[2], 'textContent');
        }

        QUnit.test('function', function(assert) {
            const markup = joint.util.svg(['<rect @selector="selector1"/><circle @group-selector="group-selector1, group-selector2" class="circle"/><g><rect style="pointer-events:auto"/><circle stroke="red"/>textContent</g>']);
            testMarkup(assert, markup);
        });

        QUnit.test('tagged template', function(assert) {
            const groupSelector1 = 'group-selector1';
            const color = 'red';
            const markup = joint.util.svg/*xml*/`
                <rect @selector="selector1"/>
                <circle @group-selector="${groupSelector1}, group-selector2" class="circle"/>
                <g><rect style="pointer-events:auto"/><circle stroke="${color}"/>textContent</g>
            `;
            testMarkup(assert, markup);
        });

        QUnit.test('foreignObject', function(assert) {
            const markup = joint.util.svg/*xml*/`
                <rect @selector="rect1"/>
                <foreignObject>
                    <div xmlns="http://www.w3.org/1999/xhtml">
                        <p @selector="p1"></p>
                    </div>
                </foreignObject>
                <rect @selector="rect2"/>
            `;
            assert.equal(markup.length, 3);
            assert.equal(markup[0].namespaceURI, 'http://www.w3.org/2000/svg');
            assert.equal(markup[0].tagName, 'rect');
            assert.equal(markup[1].namespaceURI, 'http://www.w3.org/2000/svg');
            assert.equal(markup[1].tagName, 'foreignObject');
            assert.equal(markup[1].children[0].namespaceURI, 'http://www.w3.org/1999/xhtml');
            assert.equal(markup[1].children[0].tagName, 'div');
            assert.equal(markup[1].children[0].children[0].namespaceURI, 'http://www.w3.org/1999/xhtml');
            assert.equal(markup[1].children[0].children[0].tagName, 'p');
            assert.equal(markup[2].namespaceURI, 'http://www.w3.org/2000/svg');
            assert.equal(markup[2].tagName, 'rect');
        });

        QUnit.module('textContent', function() {

            QUnit.test('multiple text nodes', function(assert) {
                const markup = joint.util.svg/*xml*/`
                    <text>a<tspan>b</tspan>c</text>
                `;
                assert.equal(markup.length, 1);
                assert.equal(markup[0].tagName, 'text');
                assert.equal(markup[0].textContent, undefined, 'text element does not have textContent property because it has non-text children');
                assert.equal(markup[0].children.length, 3);
                assert.equal(markup[0].children[0], 'a');
                assert.equal(markup[0].children[1].tagName, 'tspan');
                assert.equal(markup[0].children[1].children[0], 'b');
                assert.equal(markup[0].children[2], 'c');
            });

            QUnit.test('spaces handling', function(assert) {
                const markup1 = joint.util.svg/*xml*/`
                    <text>  a <tspan>b</tspan>
                    c</text>
                `;
                assert.equal(markup1.length, 1);
                assert.equal(markup1[0].children[0], ' a ');
                assert.equal(markup1[0].children[1].children[0], 'b');
                assert.equal(markup1[0].children[2], ' c');

                const markup2 = joint.util.svg/*xml*/`
                <text>a

                <tspan>b           </tspan>c
                </text>
                `;

                assert.equal(markup2.length, 1);
                assert.equal(markup2[0].children[0], 'a ');
                assert.equal(markup2[0].children[1].children[0], 'b ');
                assert.equal(markup2[0].children[2], 'c ');
            });

            QUnit.test('no text nodes', function(assert) {
                const markup = joint.util.svg/*xml*/`
                    <!-- 1. no characters -->
                    <text></text>
                    <!-- 2. spaces -->
                    <text> </text>
                    <!-- 3. and new line character -->
                    <text>
</text>
                    <!-- 4. spaces and new line characters -->
                    <text>

                    </text>
                    <!-- 5. spaces and elements -->
                    <text>  <tspan>a</tspan> </text>
                    <!-- 6. spaces, new line characters and elements -->
                    <text>
                         <tspan>a</tspan>
                    </text>
                    <!-- 7. comment -->
                    <text><!-- the comment --></text>
                `;
                assert.equal(markup.length, 7);
                markup.forEach(node => {
                    assert.strictEqual(node.textContent, undefined);
                });
            });
        });
    });

    QUnit.module('objectDifference', function(assert) {

        QUnit.test('should return the difference of values', function(assert) {
            const expected = { b: 2 };
            const actual = joint.util.objectDifference({ a: 1, b: 2 }, { a: 1, c: 3 });

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should return the difference of multiple values', function(assert) {
            const expected = { b: 2, c: 3 };
            const actual = joint.util.objectDifference({ a: 1, b: 2, c: 3 }, { a: 1 });

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should return the difference of nested values', function(assert) {
            const expected = {
                a: {
                    b: {
                        c: {
                            d: 4
                        }
                    }
                }
            };
            const actual = joint.util.objectDifference(
                {
                    a: {
                        b: {
                            c: {
                                d: 4
                            }
                        }
                    }
                },
                {
                    a: {
                        b: {
                            c: {
                                d: 5
                            }
                        }
                    }
                }
            );

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should return the difference of multiple nested values', function(assert) {
            const expected = {
                a: {
                    b: {
                        c: {
                            d: 4
                        }
                    }
                },
                foo: {
                    bar: {
                        baz: 5
                    }
                },
                x: 'y'
            };

            const actual = joint.util.objectDifference(
                {
                    a: {
                        b: {
                            c: {
                                d: 4
                            }
                        }
                    },
                    foo: {
                        bar: {
                            baz: 5
                        }
                    },
                    x: 'y'
                },
                {
                    a: {
                        b: {
                            c: {
                                d: 5
                            }
                        }
                    },
                    foo: {
                        bar: {
                            baz: 6
                        }
                    },
                    x: 'z'
                }
            );

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should take into account the keys of the first object', function(assert) {
            const expected = { foo: 'bar' };
            const actual = joint.util.objectDifference({ foo: 'bar' }, { a: 1, c: 3 });

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should return an empty object when the toplevel properties are the same', function(assert) {
            const expected = { foo: {}};
            const actual = joint.util.objectDifference(
                {
                    foo: {
                        x: 10,
                        y: 10
                    }
                },
                {
                    foo: {
                        x: 10,
                        y: 10
                    }
                }
            );

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should use arrays from the first object', function(assert) {
            const expected = { foo: [1, 2, 3] };
            const actual = joint.util.objectDifference(
                {
                    foo: [1, 2, 3]
                },
                {
                    foo: [1, 2, 4]
                }
            );

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should respect the `opt.maxDepth` argument', function(assert) {
            const expected = {
                foo: {
                    bar: {}
                },
                x: {
                    y: {}
                }
            };
            const actual = joint.util.objectDifference(
                {
                    foo: {
                        bar: {
                            baz: 5
                        }
                    },
                    x: {
                        y: {
                            z: 5
                        }
                    }
                },
                {
                    foo: {
                        bar: {
                            test: 5
                        }
                    },
                    x: {
                        y: {
                            test: 5
                        }
                    }
                },
                { maxDepth: 2 }
            );

            assert.deepEqual(actual, expected);
        });

        QUnit.test('should not throw `Maximum call stack size exceeded`', function(assert) {
            const object1 = {};
            const object2 = {};
            object1.foo = object2;
            object2.foo = object1;

            const expected = {
                foo: {
                    foo: {}
                }
            };

            const actual = joint.util.objectDifference(object1, object2, { maxDepth: 2 });

            assert.deepEqual(actual, expected);
        });
    });

    QUnit.module('util.toggleFullScreen()', (hooks) => {

        // The names `toggleFullScreen()` tries for each property, its `prefixes` list and
        // then the standard name, so the browser's own names never decide a result.
        const fullscreenNames = (...props) => props.flatMap((prop) => ['webkit', 'moz', 'ms', 'o', ''].map((prefix) => {
            return prefix ? prefix + prop : prop[0].toLowerCase() + prop.slice(1);
        }));

        // An own property shadows the browser's, and deleting it brings the
        // browser's back.
        let overrides = [];
        const override = (obj, names, value) => {
            names.forEach((name) => {
                Object.defineProperty(obj, name, { configurable: true, value });
                overrides.push([obj, name]);
            });
        };

        // The page reports `fullscreenElement` as its element in fullscreen,
        // and exits fullscreen through the returned spy.
        const stubPage = (doc, fullscreenElement) => {
            override(doc, fullscreenNames('FullscreenElement', 'FullScreenElement'), fullscreenElement);
            const exit = sinon.spy();
            override(doc, fullscreenNames('ExitFullscreen', 'CancelFullScreen'), exit);
            return exit;
        };

        // The element enters fullscreen through the returned spy.
        const stubElement = (el) => {
            const request = sinon.spy();
            override(el, fullscreenNames('RequestFullscreen', 'RequestFullScreen'), request);
            return request;
        };

        let iframe = null;

        // An iframe without `src` holds a same-origin about:blank page, ready at once.
        const appendFrameTarget = () => {
            iframe = document.createElement('iframe');
            document.getElementById('qunit-fixture').appendChild(iframe);
            const frameDocument = iframe.contentDocument;
            const target = frameDocument.createElement('div');
            frameDocument.body.appendChild(target);
            return target;
        };

        hooks.afterEach(() => {
            overrides.forEach(([obj, name]) => delete obj[name]);
            overrides = [];
            iframe?.remove();
            iframe = null;
        });

        QUnit.test('puts an element of a same-origin embedded page in fullscreen while its embedding pages are in fullscreen', (assert) => {
            const target = appendFrameTarget();
            stubPage(target.ownerDocument, null);
            // Under Karma the test page is itself embedded; stubbed first, so
            // when it is `window.top` the test page's stub below replaces it.
            const topExit = stubPage(window.top.document, window.top.document.body);
            const pageExit = stubPage(document, document.body);
            const request = stubElement(target);
            joint.util.toggleFullScreen(target);
            assert.ok(request.called);
            assert.ok(request.alwaysCalledOn(target));
            assert.ok(pageExit.notCalled);
            assert.ok(topExit.notCalled);
        });

        QUnit.test('exits fullscreen on the embedded page when it reports an element in fullscreen', (assert) => {
            const target = appendFrameTarget();
            const frameExit = stubPage(target.ownerDocument, target);
            const pageExit = stubPage(document, null);
            const request = stubElement(target);
            joint.util.toggleFullScreen(target);
            assert.ok(frameExit.called);
            assert.ok(frameExit.alwaysCalledOn(target.ownerDocument));
            assert.ok(request.notCalled);
            assert.ok(pageExit.notCalled);
        });

        QUnit.test('puts the current page\'s body in fullscreen without an element while its embedding page is in fullscreen', (assert) => {
            // Under Karma the test page is itself embedded. When it is
            // `window.top`, the test page's stub below replaces this one, and
            // code that reads `window.top.document` passes too.
            const topExit = stubPage(window.top.document, window.top.document.body);
            stubPage(document, null);
            const request = stubElement(document.body);
            joint.util.toggleFullScreen();
            assert.ok(request.called);
            assert.ok(request.alwaysCalledOn(document.body));
            assert.ok(topExit.notCalled);
        });

        QUnit.test('exits fullscreen on the current page without an element when it reports an element in fullscreen', (assert) => {
            // Under Karma the test page is itself embedded; stubbed first, so
            // when it is `window.top` the test page's stub below replaces it.
            const topExit = stubPage(window.top.document, window.top.document.body);
            const pageExit = stubPage(document, document.body);
            joint.util.toggleFullScreen();
            assert.ok(pageExit.called);
            assert.ok(pageExit.alwaysCalledOn(document));
            assert.ok(topExit.notCalled);
        });
    });

    QUnit.module('util.createSeededRandom()', function() {

        QUnit.test('returns the known sequence of a seed', function(assert) {
            const random = joint.util.createSeededRandom(42);
            const expected = [
                0.6011037519201636,
                0.44829055899754167,
                0.8524657934904099,
                0.6697340414393693,
                0.17481389874592423
            ];
            expected.forEach(function(value) {
                assert.equal(random(), value);
            });
        });

        QUnit.test('returns the same sequence for the same seed', function(assert) {
            const a = joint.util.createSeededRandom(7);
            const b = joint.util.createSeededRandom(7);
            const c = joint.util.createSeededRandom(8);
            const sequenceA = [];
            const sequenceB = [];
            const sequenceC = [];
            for (let i = 0; i < 100; i++) {
                sequenceA.push(a(), a(10), a(-5, 5));
                sequenceB.push(b(), b(10), b(-5, 5));
                sequenceC.push(c(), c(10), c(-5, 5));
            }
            assert.deepEqual(sequenceA, sequenceB);
            assert.notDeepEqual(sequenceA, sequenceC);
        });

        QUnit.test('random() returns numbers from the interval [0, 1)', function(assert) {
            const random = joint.util.createSeededRandom(0);
            let inRange = true;
            for (let i = 0; i < 10000; i++) {
                const value = random();
                if (value < 0 || value >= 1) inRange = false;
            }
            assert.ok(inRange);
        });

        QUnit.test('random(max) returns integers from the interval [0, max]', function(assert) {
            const random = joint.util.createSeededRandom(1);
            const values = new Set();
            for (let i = 0; i < 1000; i++) values.add(random(3));
            assert.deepEqual(Array.from(values).sort(function(a, b) { return a - b; }), [0, 1, 2, 3]);
        });

        QUnit.test('random(min, max) returns integers from the interval [min, max]', function(assert) {
            const random = joint.util.createSeededRandom(2);
            const values = new Set();
            const switched = new Set();
            for (let i = 0; i < 1000; i++) {
                values.add(random(-2, 1));
                switched.add(random(1, -2));
            }
            assert.deepEqual(Array.from(values).sort(function(a, b) { return a - b; }), [-2, -1, 0, 1]);
            assert.deepEqual(Array.from(switched).sort(function(a, b) { return a - b; }), [-2, -1, 0, 1], 'switched min and max');
        });

        QUnit.test('converts the seed to an unsigned 32-bit integer', function(assert) {
            const first = function(seed) {
                return joint.util.createSeededRandom(seed)();
            };
            assert.equal(first(1.5), first(1));
            assert.equal(first(-1), first(4294967295));
            assert.equal(first(4294967296), first(0));
            assert.equal(first(NaN), first(0));
            assert.equal(first(Infinity), first(0));
        });
    });
});
