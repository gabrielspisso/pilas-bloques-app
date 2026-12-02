#!/usr/bin/env node
/**
 * Checks the built read-only copy (site/): nothing points to a server, the dump is consistent and has no
 * personal data. Exits with 1 if something is wrong.
 *
 *   node site-rips/check-site.js [site] [site.zip]
 */
const fs = require('fs')
const path = require('path')
const { findPersonalData } = require('./lib')

const MAX_ZIP_BYTES = 150 * 1024 * 1024
// Servers this site must never talk to: the dev backend and analytics. (The placeholder that build.sh sets as the
// API address is baked into the bundle but never used, so it is not looked for.)
const SERVER_URLS = [/localhost:300\d/, /127\.0\.0\.1:300\d/, /api\.invalid/]
// Missing in the app itself, before this copy existed (an icon link of index.html): harmless, so it is not an error.
const KNOWN_MISSING = ['/logo192.png']

const walk = directory => fs.readdirSync(directory, { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)])

/** All the problems found in the copy; an empty list means it is fine. */
const checkSite = (siteDir, zipFile) => {
    const problems = []
    const fail = message => problems.push(message)
    const exists = relative => fs.existsSync(path.join(siteDir, relative))
    const readJson = relative => JSON.parse(fs.readFileSync(path.join(siteDir, relative), 'utf8'))

    if (!exists('index.html')) fail('index.html is missing')
    if (exists('emberPB')) fail('emberPB must not be part of the copy')

    // 1. Every local file that index.html loads exists.
    if (exists('index.html')) {
        const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8')
        for (const [, reference] of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
            if (/^(https?:)?\/\//.test(reference) || reference.startsWith('data:')) continue
            if (!KNOWN_MISSING.includes(reference) && !exists(reference.replace(/^\.?\//, ''))) fail(`index.html loads ${reference}, which does not exist`)
        }
    }

    // 2. The code of the app (not the vendor libraries in libs/) does not point to any server.
    const code = ['index.html', ...(exists('assets') ? walk(path.join(siteDir, 'assets')).map(file => path.relative(siteDir, file)) : [])]
        .filter(file => /\.(html|js|css)$/.test(file))
    for (const file of code) {
        const text = fs.readFileSync(path.join(siteDir, file), 'utf8')
        for (const pattern of SERVER_URLS) if (pattern.test(text)) fail(`${file} mentions ${pattern}`)
    }

    // 3. The dump: valid JSON, consistent ids and no personal data.
    if (!exists('dump/meta.json')) fail('dump/meta.json is missing')
    else {
        const meta = readJson('dump/meta.json')
        const list = exists('dump/community.json') ? readJson('dump/community.json') : (fail('dump/community.json is missing'), [])
        const files = exists('dump/challenges') ? fs.readdirSync(path.join(siteDir, 'dump/challenges')).filter(file => file.endsWith('.json')) : []
        if (meta.schema !== 1) fail(`unknown dump schema ${meta.schema}`)
        if (meta.challenges !== list.length) fail(`meta says ${meta.challenges} challenges, community.json has ${list.length}`)
        const listed = list.map(item => item.sharedId).sort()
        const stored = files.map(file => file.replace(/\.json$/, '')).sort()
        if (JSON.stringify(listed) !== JSON.stringify(stored)) fail('the ids of community.json and of challenges/ differ')

        for (const item of list) {
            if (!/^Autor \d+$/.test(item.author?.nickName) || item.author?.avatarURL !== null) fail(`${item.sharedId} has a non anonymous author`)
            if (item.isFavorite !== false || item.isMine !== false) fail(`${item.sharedId} has personal flags`)
        }
        for (const file of files) {
            const text = fs.readFileSync(path.join(siteDir, 'dump/challenges', file), 'utf8')
            if (/"(isOwner|myRating|user|_id|email)"/.test(text)) fail(`${file} has a forbidden field`)
            const detail = JSON.parse(text)
            for (const [field, value] of [['title', detail.challenge?.title], ['statement.description', detail.challenge?.statement?.description], ['statement.clue', detail.challenge?.statement?.clue]])
                findPersonalData(value).forEach(finding => fail(`${file}: ${field} looks like personal data (${finding})`))
        }
    }

    // 4. Weight.
    if (zipFile && fs.existsSync(zipFile) && fs.statSync(zipFile).size > MAX_ZIP_BYTES) fail(`site.zip is over ${MAX_ZIP_BYTES / 1024 / 1024} MB`)
    return problems
}

const sizeOf = file => fs.existsSync(file) ? (fs.statSync(file).size / 1024 / 1024).toFixed(1) + ' MB' : 'missing'

const main = () => {
    const siteDir = path.resolve(process.argv[2] || 'site')
    const zipFile = path.resolve(process.argv[3] || 'site.zip')
    const problems = checkSite(siteDir, zipFile)
    const total = fs.existsSync(siteDir) ? walk(siteDir).reduce((sum, file) => sum + fs.statSync(file).size, 0) : 0
    console.log(`site/: ${(total / 1024 / 1024).toFixed(1)} MB in ${fs.existsSync(siteDir) ? walk(siteDir).length : 0} files | site.zip: ${sizeOf(zipFile)}`)
    if (problems.length) {
        problems.forEach(problem => console.log(`  PROBLEM: ${problem}`))
        process.exit(1)
    }
    console.log('The copy looks right.')
}

module.exports = { checkSite }

if (require.main === module) main()
