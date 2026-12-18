const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions, isAllowedExternalUrl, pickAsset, parseRepo } = require('../../src/main/update-check');
const pkg = require('../../package.json');

describe('compareVersions', () => {
    test('erkennt neuere Haupt-, Neben- und Patch-Versionen', () => {
        assert.ok(compareVersions('1.0.0', '0.9.9') > 0);
        assert.ok(compareVersions('0.2.0', '0.1.9') > 0);
        assert.ok(compareVersions('0.1.1', '0.1.0') > 0);
        assert.ok(compareVersions('0.1.0', '0.2.0') < 0);
    });

    test('vergleicht numerisch statt alphabetisch', () => {
        assert.ok(compareVersions('0.1.10', '0.1.9') > 0);
        assert.ok(compareVersions('10.0.0', '9.0.0') > 0);
    });

    test('ignoriert ein führendes "v" und fehlende Stellen', () => {
        assert.equal(compareVersions('v1.2.3', '1.2.3'), 0);
        assert.equal(compareVersions('1.2', '1.2.0'), 0);
        assert.equal(compareVersions('V2', '2.0.0'), 0);
    });

    test('Vorabversionen sind älter als die fertige Version', () => {
        assert.ok(compareVersions('1.0.0', '1.0.0-beta.1') > 0);
        assert.ok(compareVersions('1.0.0-rc.1', '1.0.0') < 0);
        assert.ok(compareVersions('1.0.0-beta.10', '1.0.0-beta.2') > 0);
    });
});

describe('parseRepo', () => {
    test('liest owner/repo aus verschiedenen GitHub-URL-Formen', () => {
        assert.equal(parseRepo('https://github.com/owner/repo.git'), 'owner/repo');
        assert.equal(parseRepo('git+https://github.com/owner/repo'), 'owner/repo');
        assert.equal(parseRepo('git@github.com:owner/repo.git'), 'owner/repo');
    });

    test('lehnt Nicht-GitHub-Adressen ab', () => {
        assert.throws(() => parseRepo('https://gitlab.com/owner/repo'));
        assert.throws(() => parseRepo(undefined));
    });
});

describe('isAllowedExternalUrl', () => {
    const repo = parseRepo(pkg.repository.url);

    test('erlaubt Links ins eigene Repository', () => {
        assert.ok(isAllowedExternalUrl(`https://github.com/${repo}/releases/tag/v1.0.0`));
        assert.ok(isAllowedExternalUrl(`https://github.com/${repo}/releases/download/v1.0.0/Setup.exe`));
    });

    test('blockiert fremde Seiten und ähnlich benannte Repositories', () => {
        assert.equal(isAllowedExternalUrl('https://example.com/'), false);
        assert.equal(isAllowedExternalUrl(`https://github.com/${repo}-boese/releases`), false);
        assert.equal(isAllowedExternalUrl(`http://github.com/${repo}/releases`), false);
        assert.equal(isAllowedExternalUrl('file:///C:/Windows/System32/cmd.exe'), false);
        assert.equal(isAllowedExternalUrl(null), false);
    });
});

describe('pickAsset', () => {
    const assets = [
        'Liedertafel-1.0.0-windows-setup-x64.exe',
        'Liedertafel-1.0.0-windows-portable-x64.exe',
        'Liedertafel-1.0.0-mac-x64.dmg',
        'Liedertafel-1.0.0-mac-arm64.dmg',
        'Liedertafel-1.0.0-linux-amd64.deb',
        'SHA256SUMS.txt'
    ].map(name => ({ name, browser_download_url: `https://example/${name}` }));

    test('Windows-Installation bekommt den Installer', () => {
        const a = pickAsset(assets, { platform: 'win32', arch: 'x64', env: {} });
        assert.equal(a.name, 'Liedertafel-1.0.0-windows-setup-x64.exe');
    });

    test('portable Windows-Version bekommt die portable EXE', () => {
        const a = pickAsset(assets, { platform: 'win32', arch: 'x64', env: { PORTABLE_EXECUTABLE_FILE: 'X:\\Liedertafel.exe' } });
        assert.equal(a.name, 'Liedertafel-1.0.0-windows-portable-x64.exe');
    });

    test('macOS bekommt die dmg zur Prozessor-Architektur', () => {
        assert.equal(pickAsset(assets, { platform: 'darwin', arch: 'arm64', env: {} }).name, 'Liedertafel-1.0.0-mac-arm64.dmg');
        assert.equal(pickAsset(assets, { platform: 'darwin', arch: 'x64', env: {} }).name, 'Liedertafel-1.0.0-mac-x64.dmg');
    });

    test('macOS nimmt irgendeine dmg, wenn die Architektur fehlt', () => {
        const onlyIntel = assets.filter(a => !a.name.includes('arm64'));
        assert.equal(pickAsset(onlyIntel, { platform: 'darwin', arch: 'arm64', env: {} }).name, 'Liedertafel-1.0.0-mac-x64.dmg');
    });

    test('Linux bekommt keine Datei (Release-Seite statt deb/rpm-Raten)', () => {
        assert.equal(pickAsset(assets, { platform: 'linux', arch: 'x64', env: {} }), undefined);
    });

    test('ohne passende Datei gibt es kein Ergebnis', () => {
        assert.equal(pickAsset([], { platform: 'win32', arch: 'x64', env: {} }), undefined);
    });
});
