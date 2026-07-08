import { Router } from 'express'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import fundRoutes from './routes/fund.js'
import liveRevenueRoutes from './routes/live-revenue.js'
import lotteryRoutes from './routes/lottery.js'

const apiRouter = Router()

apiRouter.use('/auth', authRoutes)
apiRouter.use('/users', userRoutes)
apiRouter.use('/fund', fundRoutes)
apiRouter.use('/live-revenue', liveRevenueRoutes)
apiRouter.use('/lottery', lotteryRoutes)

export default apiRouter
