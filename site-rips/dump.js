#!/usr/bin/env node
/**
 * Dumps the published community challenges into static JSON files (public/dump/), without personal data.
 * It only reads public GET endpoints of the backend, with no token, and keeps just an allowlist of fields.
 *
 *   node site-rips/dump.js [--api http://127.0.0.1:3001] [--out public/dump] [--exclude id1,id2]
 */
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')
const { authorLabeler, toDumpItem, toDumpDetail, scanDump } = require('./lib')

const PAGE_SIZE = 48 // the maximum the backend accepts

const publishedIds = async fetchJson => {
    const ids = []
    for (let page = 0; ; page++) {
        const result = await fetchJson(`community/challenges?limit=${PAGE_SIZE}&page=${page}`)
        const items = result.items || []
        ids.push(...items.map(item => item.sharedId))
        if (!items.length || ids.length >= result.total) return Array.from(new Set(ids))
    }
}

/** Reads and anonymizes everything. Writes nothing. */
const buildDump = async ({ fetchJson, exclude = [] }) => {
    const ids = await publishedIds(fetchJson)
    const excluded = ids.filter(id => exclude.includes(id))
    const skipped = []
    const details = []
    for (const id of ids.filter(id => !exclude.includes(id))) {
        try {
            details.push(await fetchJson(`community/challenges/${encodeURIComponent(id)}`))
        } catch (error) {
            skipped.push({ sharedId: id, reason: error.message })
        }
    }

    // The author of the oldest challenge is "Autor 1".
    details.sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt)))
    const labelOf = authorLabeler()
    const labeled = details.map(detail => ({ detail, label: labelOf(detail.author) }))

    const items = labeled.map(({ detail, label }) => toDumpItem(detail, label)).reverse()
    const dumpDetails = Object.fromEntries(labeled.map(({ detail, label }) => [detail.sharedId, toDumpDetail(detail, label)]))
    return { items, details: dumpDetails, findings: scanDump(details), skipped, excluded, authors: new Set(labeled.map(({ label }) => label)).size }
}

const writeJson = (file, value) => {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(value))
}

/** Builds the dump and, only if no personal data was found, replaces the output folder with it. */
const run = async ({ fetchJson, outDir, exclude = [], now = new Date(), commit = 'unknown', log = console.log }) => {
    const result = await buildDump({ fetchJson, exclude })
    const { items, details, findings, skipped, excluded, authors } = result

    if (findings.length) {
        log(`Personal data found. Nothing was written. Review these fields (or use --exclude):`)
        findings.forEach(({ sharedId, field, finding }) => log(`  ${sharedId}  ${field}  (${finding})`))
        return { code: 1, ...result }
    }

    fs.rmSync(outDir, { recursive: true, force: true })
    fs.mkdirSync(outDir, { recursive: true })
    writeJson(path.join(outDir, 'meta.json'), { schema: 1, generatedAt: now.toISOString(), appCommit: commit, challenges: items.length })
    writeJson(path.join(outDir, 'community.json'), items)
    Object.entries(details).forEach(([id, detail]) => writeJson(path.join(outDir, 'challenges', `${id}.json`), detail))

    log(`Dump written to ${outDir}: ${items.length} challenges, ${authors} anonymous authors.`)
    if (excluded.length) log(`Excluded on request: ${excluded.join(', ')}`)
    skipped.forEach(({ sharedId, reason }) => log(`Skipped ${sharedId}: ${reason}`))
    return { code: 0, ...result }
}

const argument = (name, fallback) => {
    const index = process.argv.indexOf(`--${name}`)
    return index > -1 ? process.argv[index + 1] : fallback
}

const main = async () => {
    const api = argument('api', 'http://127.0.0.1:3001').replace(/\/$/, '')
    const fetchJson = async resource => {
        const response = await fetch(`${api}/${resource}`)
        if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status })
        return response.json()
    }
    let commit = 'unknown'
    try { commit = execSync('git rev-parse --short HEAD').toString().trim() } catch { /* not a repository */ }
    const { code } = await run({
        fetchJson,
        outDir: path.resolve(argument('out', 'public/dump')),
        exclude: (argument('exclude', '') || '').split(',').filter(Boolean),
        commit
    })
    process.exit(code)
}

module.exports = { buildDump, run }

if (require.main === module) main().catch(error => { console.error(error.message); process.exit(2) })
