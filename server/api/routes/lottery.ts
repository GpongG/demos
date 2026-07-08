import { Router, Request, Response } from 'express'

const router = Router()

const PRIZES = ['🎁 一等奖', '🎉 二等奖', '🌟 三等奖', '🎈 四等奖', '💫 五等奖', '🍀 幸运奖', '👑 特等奖', '💎 钻石奖']

interface SpinBody {
  delay?: number
}

// POST /api/lottery/spin — simulate a lottery draw with configurable delay
router.post('/spin', (req: Request, res: Response) => {
  const { delay: rawDelay }: SpinBody = req.body || {}
  const delay = typeof rawDelay === 'number' && rawDelay >= 0 ? rawDelay : 800 + Math.random() * 4200

  const prizeIndex = Math.floor(Math.random() * PRIZES.length)

  setTimeout(() => {
    res.json({
      code: 0,
      message: 'ok',
      data: { prizeIndex },
    })
  }, delay)
})

export { PRIZES }
export default router
