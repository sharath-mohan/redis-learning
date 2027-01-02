import express from "express"
import cors from "cors"
import process from "process"
import pino from "pino-http"
import {logger} from "./logger.js"
const PORT = 3000

const app = express()

app.use(cors())
app.use(pino())

app.get("/", (req,res) => {
  res.send("Redis mastery")
})



app.listen(PORT, () => {
  logger.info(`app is listening on http://127.0.0.1:${PORT}`)
})
async function shutdown(signal, exitCode) {
  logger.info(`${signal} received, closing connections...`);
  process.exit(exitCode);
}
process.on('SIGINT', () => shutdown('SIGINT', 130)); // ctrl+c
process.on('SIGTERM', () => shutdown('SIGTERM', 143));
