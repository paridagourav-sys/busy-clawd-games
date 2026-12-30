// Puts every game in here into hooks/games.ts: node games/build.mjs
// A game is a folder with a game.json, its costumes and, if it has any, its animations. To take one out, delete its folder and run this again.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { register } from 'node:module'

// The mod's files name each other without an ending, which Node doesn't know.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(name, context, next) {
  if (name === 'claude-code') return { url: 'data:text/javascript,export const atom=()=>({}),read=()=>{},update=()=>{}', shortCircuit: true }
  try { return await next(name, context) } catch (error) { if (!name.startsWith('.')) throw error; return next(name + '.ts', context) }
}`)}`, import.meta.url)
const { wearableFrom, actFrom } = await import('../hooks/format.ts')

const here = new URL('.', import.meta.url)
const SLOTS = ['hat', 'clothes', 'accessory']
const filesIn = (folder, make) => {
  const at = new URL(folder, here)
  if (!existsSync(at)) return []
  return readdirSync(at).filter(name => name.endsWith('.json')).sort().map(name => {
    const found = make(readFileSync(new URL(name, at), 'utf8'))
    if ('wrong' in found) throw new Error(`${folder}${name}: ${found.wrong}`)
    return [name.slice(0, -5), found.is]
  })
}
const games = readdirSync(here, { withFileTypes: true }).filter(one => one.isDirectory()).map(({ name: id }) => {
  const { name, order } = JSON.parse(readFileSync(new URL(`${id}/game.json`, here), 'utf8'))
  const all = filesIn(`${id}/costumes/`, wearableFrom)
  const costumes = Object.fromEntries(all.filter(([, one]) => !('minis' in one)).map(([file, one]) => [`${id}/${file}`, one]))
  const lookOf = who => {
    const one = costumes[`${id}/${who}`]
    if (one === undefined) throw new Error(`${id}: there is no costume “${who}”`)
    return Object.fromEntries(SLOTS.filter(slot => one[slot] !== undefined).map(slot => [slot, `${id}/${who}`]))
  }
  const crews = Object.fromEntries(all.filter(([, one]) => 'minis' in one).map(([file, one]) => [`${id}/${file}`, { name: one.name, him: lookOf(one.him), minis: Array.from({ length: 5 }, (_, i) => lookOf(one.minis[i % one.minis.length])) }]))
  const acts = Object.fromEntries(filesIn(`${id}/animations/`, actFrom).map(([file, one]) => [`${id}/${file}`, one]))

  return { order, id, name, costumes, crews, acts }
})
games.sort((one, other) => one.order - other.order)
const written = games.map(({ order: _, ...game }) => `  ${JSON.stringify(game)},`).join('\n')
writeFileSync(new URL('../hooks/games.ts', here), `import type { Crew } from './crews'
import type { Act, Costume } from './format'

// Written by games/build.mjs out of the folders beside it. Change those, not this.

/** A game he can dress up as. Whatever is in it goes by the game's id, a stroke and its own name. */
export type Game = { id: string; name: string; costumes: Readonly<Record<string, Costume>>; crews: Readonly<Record<string, Crew>>; acts: Readonly<Record<string, Act>> }
export const GAMES: readonly Game[] = [
${written}
]
`)
games.forEach(({ name, costumes, acts }) => console.log(`${name}: ${Object.keys(costumes).length} costumes, ${Object.keys(acts).length} animations`))
