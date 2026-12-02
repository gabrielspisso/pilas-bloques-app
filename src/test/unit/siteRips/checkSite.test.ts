export {}

import fs from 'fs'
import os from 'os'
import path from 'path'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { checkSite } = require('../../../../site-rips/check-site')

const item = (sharedId: string) => ({ sharedId, author: { nickName: 'Autor 1', avatarURL: null }, isFavorite: false, isMine: false })
const detail = (sharedId: string, statement: any = { description: 'Una descripción' }) =>
    ({ ...item(sharedId), challenge: { title: 'Un título', statement, sharedId } })

/** Writes a small, valid copy of the site; `change` can break something before it is checked. */
const withSite = (change: (dir: string) => void = () => { }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'))
    const write = (relative: string, content: unknown) => {
        fs.mkdirSync(path.dirname(path.join(dir, relative)), { recursive: true })
        fs.writeFileSync(path.join(dir, relative), typeof content === 'string' ? content : JSON.stringify(content))
    }
    write('index.html', '<script src="./assets/app.js"></script><link href="/logo192.png">')
    write('assets/app.js', 'console.log("hola")')
    write('dump/meta.json', { schema: 1, generatedAt: '2026-12-02T10:00:00.000Z', appCommit: 'abc', challenges: 2 })
    write('dump/community.json', [item('a'), item('b')])
    write('dump/challenges/a.json', detail('a'))
    write('dump/challenges/b.json', detail('b'))
    change(dir)
    return { dir, write, problems: checkSite(dir) as string[] }
}

describe('check-site', () => {
    const dirs: string[] = []
    const site = (change?: (dir: string) => void) => { const result = withSite(change); dirs.push(result.dir); return result }
    afterAll(() => dirs.forEach(dir => fs.rmSync(dir, { recursive: true, force: true })))

    test('a good copy has no problems (the known missing icon does not count)', () => {
        expect(site().problems).toEqual([])
    })

    test('the old Ember app must not be in the copy', () => {
        expect(site(dir => fs.mkdirSync(path.join(dir, 'emberPB'))).problems).toEqual(['emberPB must not be part of the copy'])
    })

    test('a file that index.html loads must exist', () => {
        const { problems } = site(dir => fs.rmSync(path.join(dir, 'assets/app.js')))
        expect(problems).toEqual(['index.html loads ./assets/app.js, which does not exist'])
    })

    test('the code of the app must not point to the dev servers', () => {
        const { problems } = site(dir => fs.writeFileSync(path.join(dir, 'assets/app.js'), 'fetch("http://localhost:3001/login")'))
        expect(problems).toHaveLength(1)
        expect(problems[0]).toContain('assets/app.js mentions')
    })

    test('the dump has to be consistent', () => {
        expect(site(dir => fs.rmSync(path.join(dir, 'dump/challenges/b.json'))).problems).toContain('the ids of community.json and of challenges/ differ')
        const wrongCount = site(dir => fs.writeFileSync(path.join(dir, 'dump/meta.json'), JSON.stringify({ schema: 1, challenges: 5 })))
        expect(wrongCount.problems).toContain('meta says 5 challenges, community.json has 2')
    })

    test('authors must be anonymous and nothing personal can be left', () => {
        const named = site(dir => fs.writeFileSync(path.join(dir, 'dump/community.json'),
            JSON.stringify([{ ...item('a'), author: { nickName: 'maria', avatarURL: 'a.png' } }, item('b')])))
        expect(named.problems).toEqual(['a has a non anonymous author'])

        const leaky = site(dir => fs.writeFileSync(path.join(dir, 'dump/challenges/a.json'),
            JSON.stringify({ ...detail('a', { description: 'Escribime a ana@example.com', clue: 'Llamá al 011 4444-5555' }), user: 'secret' })))
        expect(leaky.problems).toEqual(expect.arrayContaining([
            'a.json has a forbidden field',
            'a.json: statement.description looks like personal data (email)',
            'a.json: statement.clue looks like personal data (longNumber)'
        ]))
        expect(leaky.problems.join(' ')).not.toContain('ana@')
    })
})
