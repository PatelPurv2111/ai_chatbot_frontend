/** Presentation only: server text and completion timing remain authoritative. */
type Unit = { end: number; words: number }

export function revealUnits(text: string, complete: boolean): Unit[] {
  const units: Unit[] = []
  let at = 0
  while (at < text.length) {
    if (/\s/.test(text[at])) {
      at++
      continue
    }
    const tail = text.slice(at)
    const lineStart = text.slice(text.lastIndexOf("\n", at - 1) + 1, at).trim() === ""
    if (lineStart) {
      const lines = tail.split("\n")
      if (
        lines[0].includes("|") &&
        /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[1] ?? "") &&
        lines[1]?.includes("---")
      ) {
        let end = at + lines[0].length + 1 + lines[1].length
        let row = 2
        while (lines[row]?.includes("|")) {
          end += 1 + lines[row].length
          row++
        }
        if (!complete && (end === text.length || row >= lines.length - 1)) break
        units.push({ end, words: 0 })
        at = end
        continue
      }
      // A possible header must wait for the separator in a fragmented stream.
      if (!complete && lines[0].includes("|") && lines.length < 2) break
    }
    if (tail.startsWith("```")) {
      const close = text.indexOf("```", at + 3)
      if (close < 0 && !complete) break
      const end = close < 0 ? text.length : close + 3
      units.push({ end, words: 0 })
      at = end
      continue
    }
    const delimiter = tail.startsWith("**") ? "**" : tail.startsWith("`") ? "`" : null
    let end: number
    if (delimiter) {
      const close = text.indexOf(delimiter, at + delimiter.length)
      if (close < 0 && !complete) break
      end = close < 0 ? text.length : close + delimiter.length
    } else if (tail.startsWith("[")) {
      const token = /^\[[^\]\n]*\](?:\([^\n)]*\))?/.exec(tail)
      if (!token && !complete) break
      end = at + (token?.[0].length ?? tail.length)
    } else {
      const word = /^\S+/.exec(tail)![0]
      end = at + word.length
      if (!complete && end === text.length) break
    }
    units.push({ end, words: text.slice(at, end).split(/\s+/).length })
    at = end
  }
  return units
}

export const revealDuration = (words: number) =>
  Math.min(4000, Math.max(2000, words * 50))

/** One scheduled tick, elapsed-time progress, and a separate network finish. */
export class AnswerReveal {
  private text = ""
  private visible = 0
  private complete = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private started: number | undefined
  private disposed = false
  private reduced = false
  private ready = false

  constructor(
    private onText: (text: string) => void,
    private onReady: () => void,
  ) {}

  append(delta: string) {
    if (this.disposed) return
    this.text += delta
    this.schedule()
  }

  finish(text: string) {
    if (this.disposed) return
    if (text !== this.text) {
      // Reconcile the authoritative answer, never append it twice.
      if (!text.startsWith(this.text.slice(0, this.visible))) this.reset()
      this.text = text
    }
    this.complete = true
    if (
      this.visible > 0 &&
      this.started === undefined &&
      revealUnits(this.text, true)
        .filter((unit) => unit.end > this.visible)
        .reduce((sum, unit) => sum + unit.words, 0) <= 2
    ) {
      this.flush()
      return
    }
    this.started ??= Date.now()
    this.tick()
  }

  reset() {
    this.clearTimer()
    this.text = ""
    this.visible = 0
    this.complete = false
    this.started = undefined
    this.ready = false
    this.onText("")
  }

  setReducedMotion(value: boolean) {
    this.reduced = value
    if (value) this.flush()
  }

  flush() {
    if (this.disposed) return
    this.clearTimer()
    // During generation, keep incomplete structured blocks hidden.
    const units = revealUnits(this.text, this.complete)
    this.visible = this.complete ? this.text.length : (units.at(-1)?.end ?? 0)
    this.onText(this.text.slice(0, this.visible))
    if (this.complete) this.notifyReady()
  }

  cancel() {
    this.disposed = true
    this.clearTimer()
  }

  private clearTimer() {
    if (this.timer !== undefined) clearTimeout(this.timer)
    this.timer = undefined
  }

  private notifyReady(delay = 0) {
    if (this.ready || this.disposed) return
    if (delay) {
      this.timer = setTimeout(() => {
        this.timer = undefined
        this.notifyReady()
      }, delay)
      return
    }
    this.ready = true
    this.onReady()
  }

  private schedule() {
    if (this.timer === undefined && !this.disposed)
      this.timer = setTimeout(() => this.tick(), 32)
  }

  private tick() {
    this.clearTimer()
    if (this.disposed) return
    if (this.reduced) {
      this.flush()
      return
    }
    const units = revealUnits(this.text, this.complete)
    const remaining = units.filter((u) => u.end > this.visible)
    const weight = remaining.reduce((sum, unit) => sum + unit.words, 0)
    // Small, paced network chunks (including greetings) need no second typing pass.
    if (!this.complete && weight <= 2 && this.started === undefined) {
      this.visible = units.at(-1)?.end ?? this.visible
      this.started = undefined
    } else if (remaining.length) {
      this.started ??= Date.now()
      const allWords = units.reduce((sum, unit) => sum + unit.words, 0)
      const fraction = Math.min(1, (Date.now() - this.started) / revealDuration(allWords))
      const allowed = Math.max(1, Math.floor(allWords * fraction))
      let seen = 0
      for (const unit of units) {
        seen += unit.words
        if (seen > allowed && fraction < 1) break
        this.visible = Math.max(this.visible, unit.end)
      }
      if (fraction === 1) this.visible = units.at(-1)?.end ?? this.visible
    }
    if (this.complete && this.visible >= (units.at(-1)?.end ?? 0))
      this.visible = this.text.length
    this.onText(this.text.slice(0, this.visible))
    if (this.complete && this.visible === this.text.length) {
      this.notifyReady(units.every((unit) => unit.words === 0) ? 150 : 0)
      return
    }
    if (remaining.length && this.visible < (units.at(-1)?.end ?? 0)) this.schedule()
  }
}
