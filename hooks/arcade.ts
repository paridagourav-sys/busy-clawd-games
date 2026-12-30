import { CREWS } from './crews'
import { GAMES } from './games'
import { know } from './puppet'
import { hang } from './tailor'

/**
 * Has everything out of the games stand with what he comes with. The hooks and his drawing share nothing, so each of them imports this,
 * and has it there before anything that somebody made themselves.
 */
for (const { costumes, crews, acts } of GAMES) {
  hang(costumes)
  Object.assign(CREWS, crews)
  know(acts)
}
